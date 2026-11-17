import { Readable } from "stream";
import { Timestamp } from "firebase-admin/firestore";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { archiveAuditLogsOlderThan, serializeAuditLine } from "./db/auditLogArchive.js";

// fix2.test.ts와 동일한 모듈 수준 mock 패턴
const mockBatchDelete = vi.fn(), mockBatchCommit = vi.fn().mockResolvedValue(undefined);
const mockUpdate = vi.fn().mockResolvedValue(undefined);
const mockAdd = vi.fn().mockResolvedValue({ id: "run-fix4-1", update: mockUpdate });
const mockStoragePut = vi.fn(), mockStorageGetObject = vi.fn();
let mockDocs: any[] = [];

vi.mock("./storagePrivate.js", () => ({
  privatePut: (...args: any[]) => mockStoragePut(...args),
  privateGetObject: (...args: any[]) => mockStorageGetObject(...args),
  privateSignedUrl: vi.fn(),
  privateDelete: vi.fn(),
}));

const mockDocSet = vi.fn().mockResolvedValue(undefined);
const fix4LeaseMap = new Map<string, any>();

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
    collection: vi.fn((name: string) => {
      if (name === "cron_leases") {
        return {
          doc: vi.fn((docId: string) => ({
            get: vi.fn(async () => ({ exists: fix4LeaseMap.has(docId), data: () => fix4LeaseMap.get(docId) })),
            set: vi.fn(async (data: any) => { fix4LeaseMap.set(docId, data); }),
            delete: vi.fn(async () => { fix4LeaseMap.delete(docId); }),
          })),
        };
      }
      if (name === "retention_runs") {
        return { add: mockAdd, doc: vi.fn((id: string) => ({ id, set: mockDocSet, update: mockUpdate })) };
      }
      return { where: vi.fn().mockReturnThis(), startAfter: vi.fn().mockReturnThis(), limit: vi.fn().mockReturnThis(), get: vi.fn(async () => ({ docs: mockDocs })) };
    }),
    batch: vi.fn(() => ({ delete: mockBatchDelete, commit: mockBatchCommit })),
  },
}));

function resetCollectionMock(firestore: any) {
  (firestore.collection as ReturnType<typeof vi.fn>).mockImplementation((name: string) => {
    if (name === "cron_leases") {
      return {
        doc: vi.fn((docId: string) => ({
          get: vi.fn(async () => ({ exists: fix4LeaseMap.has(docId), data: () => fix4LeaseMap.get(docId) })),
          set: vi.fn(async (data: any) => { fix4LeaseMap.set(docId, data); }),
          delete: vi.fn(async () => { fix4LeaseMap.delete(docId); }),
        })),
      };
    }
    if (name === "retention_runs") {
      return { add: mockAdd, doc: vi.fn((id: string) => ({ id, set: mockDocSet, update: mockUpdate })) };
    }
    return { where: vi.fn().mockReturnThis(), startAfter: vi.fn().mockReturnThis(), limit: vi.fn().mockReturnThis(), get: vi.fn(async () => ({ docs: mockDocs })) };
  });
}

describe("auditLogArchive: fix4 — opus P2 3건", () => {
  let mockFirestore: any;

  beforeEach(async () => {
    vi.clearAllMocks(); mockDocs = [];
    fix4LeaseMap.clear();
    mockDocSet.mockResolvedValue(undefined);
    mockAdd.mockResolvedValue({ id: "run-fix4-1", update: mockUpdate });
    mockBatchCommit.mockResolvedValue(undefined);
    const mod = await import("./_core/firestore.js");
    mockFirestore = mod.firestore;
    resetCollectionMock(mockFirestore);
  });

  // ── 항목 1: 혼합 라운드(성공+skip) → partial 요약 ──────────────────────
  it("FIX4-1 혼합 라운드(성공1·skip1) → 요약 status:partial, deleted:1, skipped:1", async () => {
    // batchSize=1 로 라운드1=성공, 라운드2=skip, 라운드3=empty
    const makeDoc = (id: string) => ({
      id, ref: { id },
      data: () => ({ id, action: "lead.update", createdAt: new Date("2024-08-01") }),
    });
    const roundDocs = [
      [makeDoc("log-r1")],  // 라운드0: 성공 예정
      [makeDoc("log-r2")],  // 라운드1: skip 예정
      [],                    // 라운드2: end
    ];
    let getRound = 0;
    const getFn = vi.fn(async () => {
      const docs = roundDocs[getRound] ?? [];
      getRound++;
      return { docs };
    });
    mockFirestore.collection.mockImplementation((name: string) => {
      if (name === "cron_leases") {
        return {
          doc: vi.fn((docId: string) => ({
            get: vi.fn(async () => ({ exists: fix4LeaseMap.has(docId), data: () => fix4LeaseMap.get(docId) })),
            set: vi.fn(async (data: any) => { fix4LeaseMap.set(docId, data); }),
            delete: vi.fn(async () => { fix4LeaseMap.delete(docId); }),
          })),
        };
      }
      if (name === "retention_runs") {
        return { add: mockAdd, doc: vi.fn((id: string) => ({ id, set: mockDocSet, update: mockUpdate })) };
      }
      return { where: vi.fn().mockReturnThis(), startAfter: vi.fn().mockReturnThis(), limit: vi.fn().mockReturnThis(), get: getFn };
    });

    // 라운드0: 올바른 read-back
    const line1 = serializeAuditLine({ id: "log-r1", action: "lead.update", createdAt: new Date("2024-08-01") });
    mockStoragePut.mockResolvedValueOnce({ key: "auditLogs/2024-08/r1.ndjson", url: "https://r2/r1" });
    mockStorageGetObject.mockResolvedValueOnce({ stream: line1 + "\n" });

    // 라운드1: 해시 불일치(빈 내용)로 skip
    mockStoragePut.mockResolvedValueOnce({ key: "auditLogs/2024-08/r2.ndjson", url: "https://r2/r2" });
    mockStorageGetObject.mockResolvedValueOnce({ stream: "" });

    const addRecords: any[] = [];
    mockAdd.mockImplementation(async (data: any) => {
      addRecords.push(data);
      return { id: `run-${addRecords.length}`, update: vi.fn().mockResolvedValue(undefined) };
    });

    const res = await archiveAuditLogsOlderThan(365, { maxRounds: 3, batchSize: 1 });

    expect(res.deleted).toBe(1);
    expect(res.skipped).toBe(1);
    // 요약 레코드 = 마지막 add()
    const summary = addRecords[addRecords.length - 1];
    expect(summary.status).toBe("partial");
    expect(summary.deleted).toBe(1);
    expect(summary.skipped).toBe(1);
  });

  // ── 항목 2: transformToByteArray 목 → 삭제 1 ──────────────────────────
  it("FIX4-2 transformToByteArray 목 → 삭제 1", async () => {
    const d1 = { id: "log-tba-1", ref: { id: "log-tba-1" }, data: () => ({ id: "log-tba-1", action: "export.read", createdAt: new Date("2024-08-01") }) };
    mockDocs = [d1];
    const line = serializeAuditLine({ id: "log-tba-1", action: "export.read", createdAt: new Date("2024-08-01") });
    const payloadBuf = Buffer.from(line + "\n", "utf-8");
    mockStoragePut.mockResolvedValueOnce({ key: "auditLogs/2024-08/tba.ndjson", url: "https://r2/tba" });
    // transformToByteArray 목: Uint8Array 반환 (Buffer·on 없음)
    mockStorageGetObject.mockResolvedValueOnce({
      stream: { transformToByteArray: async () => new Uint8Array(payloadBuf) },
    });
    const res = await archiveAuditLogsOlderThan(365, { maxRounds: 1, batchSize: 500 });
    expect(res.deleted).toBe(1);
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });

  // ── 항목 3: Readable.from([Buffer]) 목 → 삭제 1 ───────────────────────
  it("FIX4-3 Node Readable 목(Readable.from) → 삭제 1", async () => {
    const d1 = { id: "log-readable-1", ref: { id: "log-readable-1" }, data: () => ({ id: "log-readable-1", action: "auth.login", createdAt: new Date("2024-08-01") }) };
    mockDocs = [d1];
    const line = serializeAuditLine({ id: "log-readable-1", action: "auth.login", createdAt: new Date("2024-08-01") });
    const payloadBuf = Buffer.from(line + "\n", "utf-8");
    mockStoragePut.mockResolvedValueOnce({ key: "auditLogs/2024-08/readable.ndjson", url: "https://r2/readable" });
    mockStorageGetObject.mockResolvedValueOnce({ stream: Readable.from([payloadBuf]) });
    const res = await archiveAuditLogsOlderThan(365, { maxRounds: 1, batchSize: 500 });
    expect(res.deleted).toBe(1);
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });

  // ── 항목 4: transformToString 만 가진 목 → skipped (삭제 0) ───────────
  it("FIX4-4 transformToString 전용 목 → skipped (삭제 0, 바이트 손실 경로 제거 확인)", async () => {
    const d1 = { id: "log-tts-1", ref: { id: "log-tts-1" }, data: () => ({ id: "log-tts-1", action: "lead.delete", createdAt: new Date("2024-08-01") }) };
    mockDocs = [d1];
    const line = serializeAuditLine({ id: "log-tts-1", action: "lead.delete", createdAt: new Date("2024-08-01") });
    mockStoragePut.mockResolvedValueOnce({ key: "auditLogs/2024-08/tts.ndjson", url: "https://r2/tts" });
    // transformToString만 있고 transformToByteArray·on 없음 → throw → catch → roundValid=false → skipped
    mockStorageGetObject.mockResolvedValueOnce({ stream: { transformToString: async () => line + "\n" } });
    const res = await archiveAuditLogsOlderThan(365, { maxRounds: 1, batchSize: 500 });
    expect(res.deleted).toBe(0);
    expect(res.skipped).toBe(1);
    expect(mockBatchDelete).not.toHaveBeenCalled();
    expect(mockBatchCommit).not.toHaveBeenCalled();
  });

  // ── 항목 3(PLAN §3): pending add() 실패 → reject, batchDelete·batchCommit 0 ──
  it("FIX4-5 pending add() 실패 → 함수 reject, batchDelete·batchCommit 호출 0", async () => {
    const d1 = { id: "log-pending-fail-1", ref: { id: "log-pending-fail-1" }, data: () => ({ id: "log-pending-fail-1", action: "admin.export", createdAt: new Date("2024-08-01") }) };
    mockDocs = [d1];
    const line = serializeAuditLine({ id: "log-pending-fail-1", action: "admin.export", createdAt: new Date("2024-08-01") });
    const payloadBuf = Buffer.from(line + "\n", "utf-8");
    mockStoragePut.mockResolvedValueOnce({ key: "auditLogs/2024-08/pfail.ndjson", url: "https://r2/pfail" });
    mockStorageGetObject.mockResolvedValueOnce({ stream: payloadBuf });
    mockDocSet.mockRejectedValueOnce(new Error("pending fail"));
    await expect(archiveAuditLogsOlderThan(365, { maxRounds: 1, batchSize: 500 })).rejects.toThrow("pending fail");
    expect(mockBatchDelete).not.toHaveBeenCalled();
    expect(mockBatchCommit).not.toHaveBeenCalled();
  });

  // ── FIX5-1: 요약 add() 만 reject → 함수 정상 반환 ──────────────────────
  it("FIX5-1 요약 add() 만 reject → 정상 반환 deleted:1, console.error 1회, batch.commit 1회", async () => {
    const d1 = { id: "log-summary-fail-1", ref: { id: "log-summary-fail-1" }, data: () => ({ id: "log-summary-fail-1", action: "lead.update", createdAt: new Date("2024-08-01") }) };
    mockDocs = [d1];
    const line = serializeAuditLine({ id: "log-summary-fail-1", action: "lead.update", createdAt: new Date("2024-08-01") });
    const payloadBuf = Buffer.from(line + "\n", "utf-8");
    mockStoragePut.mockResolvedValueOnce({ key: "auditLogs/2024-08/sfail.ndjson", url: "https://r2/sfail" });
    mockStorageGetObject.mockResolvedValueOnce({ stream: payloadBuf });

    // Pending record is written via doc.set; summary is written via add()
    mockAdd.mockRejectedValueOnce(new Error("summary write failed"));

    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const res = await archiveAuditLogsOlderThan(365, { maxRounds: 1, batchSize: 500 });

    expect(res.deleted).toBe(1);
    expect(consoleSpy).toHaveBeenCalledTimes(1);
    expect(consoleSpy.mock.calls[0][0]).toContain("요약 기록 실패");
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);

    consoleSpy.mockRestore();
  });
});

