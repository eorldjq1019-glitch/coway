import { describe, it, expect, vi, beforeEach } from "vitest";
import { computeCutoffDate, runLeadRetentionPurge, resolveRetentionDays, purgeAuditLogs } from "./db/retention.js";
import { serializeAuditLine } from "./db/auditLogArchive.js";

const mockBatchSet = vi.fn(), mockBatchDelete = vi.fn(), mockBatchCommit = vi.fn().mockResolvedValue(undefined), mockAdd = vi.fn().mockResolvedValue({ id: "run-123", update: vi.fn().mockResolvedValue(undefined) }), mockGet = vi.fn(), mockStoragePut = vi.fn(), mockStorageGetObject = vi.fn();
let mockAuditLogDocs: any[] = [];
vi.mock("./storagePrivate.js", () => ({
  privatePut: (...args: any[]) => mockStoragePut(...args),
  privateGetObject: (...args: any[]) => mockStorageGetObject(...args),
  privateSignedUrl: vi.fn(),
  privateDelete: vi.fn(),
}));

const retentionLeaseMap = new Map<string, any>();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: vi.fn(async (ref: any) => ref.get()),
        set: vi.fn(async (ref: any, data: any, opts?: any) => ref.set(data, opts)),
        update: vi.fn(async (ref: any, data: any) => ref.update?.(data)),
        create: vi.fn(async (ref: any, data: any) => ref.set(data)),
        delete: vi.fn(async (ref: any) => ref.delete?.()),
      };
      return cb(tx);
    }),
    collection: vi.fn((collName: string) => {
      if (collName === "cron_leases") {
        return {
          doc: vi.fn((docId: string) => ({
            get: vi.fn(async () => ({ exists: retentionLeaseMap.has(docId), data: () => retentionLeaseMap.get(docId) })),
            set: vi.fn(async (data: any) => { retentionLeaseMap.set(docId, data); }),
            delete: vi.fn(async () => { retentionLeaseMap.delete(docId); }),
          })),
        };
      }
      const isAuditQuery = collName === "auditLogs";
      let filterCutoff: number | null = null;
      const colObj: any = {
        doc: vi.fn(() => ({
          get: vi.fn().mockResolvedValue({ exists: true, data: () => ({ retentionDays: 1826 }) }),
          set: vi.fn().mockResolvedValue(undefined),
        })),
        where: vi.fn((field: string, _op: string, val: any) => {
          if (field === "createdAt" && isAuditQuery) {
            filterCutoff = val?.toDate ? val.toDate().getTime() : val instanceof Date ? val.getTime() : new Date(val).getTime();
          }
          if (field === "purgeIncomplete") {
            return {
              limit: () => ({
                get: vi.fn().mockResolvedValue({ docs: [] }),
              }),
            };
          }
          return colObj;
        }),
        orderBy: vi.fn().mockReturnThis(), startAfter: vi.fn().mockReturnThis(), limit: vi.fn().mockReturnThis(),
        get: vi.fn(async () => {
          if (isAuditQuery && mockAuditLogDocs.length > 0) {
            const docs = mockAuditLogDocs.filter((d) => {
              const ct = d.data().createdAt;
              const t = ct?.toDate ? ct.toDate().getTime() : ct instanceof Date ? ct.getTime() : new Date(ct).getTime();
              return filterCutoff === null || t < filterCutoff;
            });
            return { docs };
          }
          return mockGet();
        }),
        add: mockAdd,
      };
      return colObj;
    }),
    batch: vi.fn(() => ({ set: mockBatchSet, delete: mockBatchDelete, commit: mockBatchCommit })),
  },
}));

describe("HOTFIX13-A & C & D: Retention Policy & Pagination Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    retentionLeaseMap.clear();
    mockAuditLogDocs = [];
  });

  it("1. 기준일 계산: retentionDays 기준 과거 시점 정확 계산", () => {
    const now = new Date("2026-09-03T12:00:00.000Z");
    const cutoff365 = computeCutoffDate(365, now);
    expect(Math.round((now.getTime() - cutoff365.getTime()) / 86400000)).toBe(365);
  });

  it("2. resolveRetentionDays: 계약 건 1826일, 일반 1826일", () => {
    expect(resolveRetentionDays({ status: "installed" })).toBe(1826);
    expect(resolveRetentionDays({ status: "completed" })).toBe(1826);
    expect(resolveRetentionDays({ contractNumber: "CW-2026" })).toBe(1826);
    expect(resolveRetentionDays({ status: "new" })).toBe(1826);
    expect(resolveRetentionDays(null)).toBe(1826);
  });

  it("3. 보유기간 초과 일반 리드 파기: 마스킹 및 비식별화 처리", async () => {
    const expiredDoc = {
      id: "lead-old", ref: { id: "lead-old", update: vi.fn().mockResolvedValue(undefined) },
      data: () => ({ name: "홍길동", phone: "01012345678", email: "h@c.test", createdAt: new Date(Date.now() - 1900 * 86400000), isPurged: false }),
    };
    mockGet.mockResolvedValueOnce({ docs: [expiredDoc] });
    const result = await runLeadRetentionPurge("auto_test", 1826);
    expect(result.processedCount).toBe(1);
    expect(mockBatchSet).toHaveBeenCalledWith(
      expiredDoc.ref,
      expect.objectContaining({ name: "***", phone: "010-****-****", email: "***@***.***", isPurged: true, purgedReason: expect.stringContaining("1826일") }),
      { merge: true }
    );
  });

  it("4. 5년 미만 계약 건은 제외, 5년 초과는 파기", async () => {
    const contractUnder5Years = {
      id: "c-rec", ref: { id: "c-rec", update: vi.fn().mockResolvedValue(undefined) },
      data: () => ({ name: "고객1", status: "installed", createdAt: new Date(Date.now() - 400 * 86400000), isPurged: false }),
    };
    const contractOver5Years = {
      id: "c-old", ref: { id: "c-old", update: vi.fn().mockResolvedValue(undefined) },
      data: () => ({ name: "고객2", status: "installed", createdAt: new Date(Date.now() - 2000 * 86400000), isPurged: false }),
    };
    mockGet.mockResolvedValueOnce({ docs: [contractUnder5Years, contractOver5Years] });
    const result = await runLeadRetentionPurge("auto_test", 1826);
    expect(result.processedCount).toBe(1);
    expect(mockBatchSet).not.toHaveBeenCalledWith(contractUnder5Years.ref, expect.anything(), expect.anything());
    expect(mockBatchSet).toHaveBeenCalledWith(
      contractOver5Years.ref,
      expect.objectContaining({ name: "***", phone: "010-****-****", isPurged: true, purgedReason: expect.stringContaining("1826일") }),
      { merge: true }
    );
  });

  it("5. 커서 페이지네이션: 계약 건 120건 뒤 만료 비계약 리드 1건 정상 파기", async () => {
    const round1Docs = Array.from({ length: 100 }, (_, i) => ({
      id: `contract-r1-${i}`, ref: { id: `contract-r1-${i}`, update: vi.fn().mockResolvedValue(undefined) },
      data: () => ({ status: "installed", createdAt: new Date(Date.now() - 400 * 86400000), isPurged: false }),
    }));
    const round2Docs = [
      ...Array.from({ length: 20 }, (_, i) => ({
        id: `contract-r2-${i}`, ref: { id: `contract-r2-${i}`, update: vi.fn().mockResolvedValue(undefined) },
        data: () => ({ status: "installed", createdAt: new Date(Date.now() - 400 * 86400000), isPurged: false }),
      })),
      { id: "lead-expired-target", ref: { id: "lead-expired-target", update: vi.fn().mockResolvedValue(undefined) }, data: () => ({ status: "in-progress", createdAt: new Date(Date.now() - 2000 * 86400000), isPurged: false }) },
    ];

    mockGet.mockResolvedValueOnce({ docs: round1Docs }).mockResolvedValueOnce({ docs: round2Docs });

    const result = await runLeadRetentionPurge("auto_test", 1826);
    expect(result.processedCount).toBe(1);
    expect(mockBatchSet).toHaveBeenCalledWith(
      expect.objectContaining({ id: "lead-expired-target" }),
      expect.objectContaining({ isPurged: true }),
      { merge: true }
    );
  });

  it("6-1. purgeAuditLogs: 업로드 검증 성공 → 삭제 1회", async () => {
    const now = Date.now();
    const log364 = { id: "log-364", ref: { id: "log-364" }, data: () => ({ id: "log-364", createdAt: new Date(now - 364 * 86400000) }) };
    const log366 = { id: "log-366", ref: { id: "log-366" }, data: () => ({ id: "log-366", createdAt: new Date(now - 366 * 86400000) }) };
    mockAuditLogDocs = [log364, log366];
    mockStoragePut.mockResolvedValueOnce({ key: "auditLogs/2025-09/test.ndjson", url: "https://r2.coway/test" });
    mockStorageGetObject.mockResolvedValueOnce({
      stream: serializeAuditLine({ id: "log-366", createdAt: new Date(now - 366 * 86400000) }) + "\n",
    });

    const res = await purgeAuditLogs();
    expect(res.deleted).toBe(1);
    expect(res.archived).toBe(1);
    expect(mockBatchDelete).toHaveBeenCalledWith(log366.ref);
    expect(mockBatchDelete).not.toHaveBeenCalledWith(log364.ref);
    expect(mockBatchCommit).toHaveBeenCalled();
    expect(mockAdd).toHaveBeenCalledWith(expect.objectContaining({ type: "audit_logs_archive", planned: 1 }));
  });

  it("6-2. purgeAuditLogs: 업로드 검증 실패 → 삭제 0회", async () => {
    const now = Date.now();
    const log366 = { id: "log-366", ref: { id: "log-366" }, data: () => ({ id: "log-366", createdAt: new Date(now - 366 * 86400000) }) };
    mockAuditLogDocs = [log366];
    mockStoragePut.mockResolvedValueOnce({ key: "auditLogs/2025-09/test.ndjson", url: "https://r2.coway/test" });
    mockStorageGetObject.mockResolvedValueOnce({ stream: JSON.stringify({ id: "wrong-id" }) + "\n" });

    const res = await purgeAuditLogs();
    expect(res.deleted).toBe(0);
    expect(res.skipped).toBe(1);
    expect(mockBatchDelete).not.toHaveBeenCalled();
  });

  it("7. 생성 1,800일 전 일반 건 (종료일 없음): 1826일 미만으로 파기 제외", async () => {
    const unexpiredDoc = {
      id: "lead-1800d", ref: { id: "lead-1800d" },
      data: () => ({ name: "김철수", status: "new", createdAt: new Date(Date.now() - 1800 * 86400000), isPurged: false }),
    };
    mockGet.mockResolvedValueOnce({ docs: [unexpiredDoc] });
    const result = await runLeadRetentionPurge("auto_test", 1826);
    expect(result.processedCount).toBe(0);
    expect(mockBatchSet).not.toHaveBeenCalled();
  });

  it("8. 생성 1,827일 전 일반 건: 1826일 초과로 파기 및 마스킹", async () => {
    const expiredDoc = {
      id: "lead-1827d", ref: { id: "lead-1827d", update: vi.fn().mockResolvedValue(undefined) },
      data: () => ({ name: "이영희", phone: "01098765432", status: "new", createdAt: new Date(Date.now() - 1827 * 86400000), isPurged: false }),
    };
    mockGet.mockResolvedValueOnce({ docs: [expiredDoc] });
    const result = await runLeadRetentionPurge("auto_test", 1826);
    expect(result.processedCount).toBe(1);
    expect(mockBatchSet).toHaveBeenCalledWith(
      expiredDoc.ref,
      expect.objectContaining({ name: "***", phone: "010-****-****", isPurged: true, purgedReason: expect.stringContaining("1826일") }),
      { merge: true }
    );
  });

  it("9. 종료일(updatedAt)이 생성일보다 늦을 때 종료일 기준 보존 연장", async () => {
    const docWithRecentUpdate = {
      id: "lead-updated-recently", ref: { id: "lead-updated-recently" },
      data: () => ({
        name: "박지성", status: "new",
        createdAt: new Date(Date.now() - 1900 * 86400000),
        updatedAt: new Date(Date.now() - 100 * 86400000),
        isPurged: false,
      }),
    };
    mockGet.mockResolvedValueOnce({ docs: [docWithRecentUpdate] });
    const result = await runLeadRetentionPurge("auto_test", 1826);
    expect(result.processedCount).toBe(0);
    expect(mockBatchSet).not.toHaveBeenCalled();
  });
});
