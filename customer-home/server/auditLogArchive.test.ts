import crypto from "crypto";
import { Timestamp } from "firebase-admin/firestore";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { archiveAuditLogsOlderThan, serializeAuditLine } from "./db/auditLogArchive.js";

const mockBatchDelete = vi.fn();
const mockBatchCommit = vi.fn().mockResolvedValue(undefined);
const mockUpdate = vi.fn().mockResolvedValue(undefined);
const mockAdd = vi.fn().mockResolvedValue({ id: "run-archive-1", update: mockUpdate });
const mockStoragePut = vi.fn();
const mockStorageGetObject = vi.fn();
let mockDocs: any[] = [];

vi.mock("./storagePrivate.js", () => ({
  privatePut: (...args: any[]) => mockStoragePut(...args),
  privateGetObject: (...args: any[]) => mockStorageGetObject(...args),
  privateSignedUrl: vi.fn(),
  privateDelete: vi.fn(),
}));

const mockDocSet = vi.fn().mockResolvedValue(undefined);
const archiveLeaseMap = new Map<string, any>();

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
            get: vi.fn(async () => ({ exists: archiveLeaseMap.has(docId), data: () => archiveLeaseMap.get(docId) })),
            set: vi.fn(async (data: any) => { archiveLeaseMap.set(docId, data); }),
            delete: vi.fn(async () => { archiveLeaseMap.delete(docId); }),
          })),
        };
      }
      if (name === "retention_runs") {
        return {
          add: mockAdd,
          doc: vi.fn((id: string) => ({
            id,
            set: mockDocSet,
            update: mockUpdate,
          })),
        };
      }
      return {
        where: vi.fn().mockReturnThis(),
        startAfter: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        get: vi.fn(async () => ({ docs: mockDocs })),
      };
    }),
    batch: vi.fn(() => ({ delete: mockBatchDelete, commit: mockBatchCommit })),
  },
}));

describe("auditLogArchive: Cold Storage Migration to R2 Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    archiveLeaseMap.clear();
    mockDocs = [];
    mockAdd.mockResolvedValue({ id: "run-archive-1", update: mockUpdate });
    mockBatchCommit.mockResolvedValue(undefined);
  });

  it("(a) 월별 키 분리: 9월·10월 문서가 각각 분리되어 2개의 ndjson 객체로 업로드된다", async () => {
    const docSep = {
      id: "log-sep-1",
      ref: { id: "log-sep-1" },
      data: () => ({ id: "log-sep-1", action: "export.read", createdAt: new Date("2024-09-15T12:00:00.000Z") }),
    };
    const docOct = {
      id: "log-oct-1",
      ref: { id: "log-oct-1" },
      data: () => ({ id: "log-oct-1", action: "lead.update", createdAt: new Date("2024-10-20T12:00:00.000Z") }),
    };
    mockDocs = [docSep, docOct];

    mockStoragePut
      .mockResolvedValueOnce({ key: "auditLogs/2024-09/2026-09-13T000000Z-0.ndjson", url: "https://r2/sep" })
      .mockResolvedValueOnce({ key: "auditLogs/2024-10/2026-09-13T000000Z-0.ndjson", url: "https://r2/oct" });

    mockStorageGetObject
      .mockResolvedValueOnce({
        stream: serializeAuditLine({ id: "log-sep-1", action: "export.read", createdAt: new Date("2024-09-15T12:00:00.000Z") }) + "\n",
      })
      .mockResolvedValueOnce({
        stream: serializeAuditLine({ id: "log-oct-1", action: "lead.update", createdAt: new Date("2024-10-20T12:00:00.000Z") }) + "\n",
      });

    const res = await archiveAuditLogsOlderThan(365, { maxRounds: 1, batchSize: 500 });
    expect(res.archived).toBe(2);
    expect(res.deleted).toBe(2);
    expect(res.skipped).toBe(0);
    expect(res.objects.length).toBe(2);
    expect(res.objects[0]).toContain("2024-09");
    expect(res.objects[1]).toContain("2024-10");
    expect(mockBatchDelete).toHaveBeenCalledWith(docSep.ref);
    expect(mockBatchDelete).toHaveBeenCalledWith(docOct.ref);
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });

  it("(b) ndjson 줄 수·id 일치: 한 줄당 1개 JSON 및 id 일치 확인 후 일괄 삭제", async () => {
    const d1 = { id: "log-1", ref: { id: "log-1" }, data: () => ({ id: "log-1", action: "a1", createdAt: new Date("2024-08-01") }) };
    const d2 = { id: "log-2", ref: { id: "log-2" }, data: () => ({ id: "log-2", action: "a2", createdAt: new Date("2024-08-02") }) };
    mockDocs = [d1, d2];

    let uploadedPayload = "";
    mockStoragePut.mockImplementation(async (_key, buf) => {
      uploadedPayload = buf.toString("utf-8");
      return { key: "auditLogs/2024-08/obj.ndjson", url: "https://r2/obj" };
    });

    mockStorageGetObject.mockImplementation(async () => ({ stream: uploadedPayload }));

    const res = await archiveAuditLogsOlderThan(365, { maxRounds: 1, batchSize: 500 });
    expect(res.archived).toBe(2);
    expect(res.deleted).toBe(2);
    expect(res.skipped).toBe(0);

    const lines = uploadedPayload.trim().split("\n");
    expect(lines.length).toBe(2);
    expect(JSON.parse(lines[0] ?? "{}").id).toBe("log-1");
    expect(JSON.parse(lines[1] ?? "{}").id).toBe("log-2");
    expect(mockBatchDelete).toHaveBeenCalledWith(d1.ref);
    expect(mockBatchDelete).toHaveBeenCalledWith(d2.ref);
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });

  it("(c) read-back 불일치 시 skipped + 삭제 0: 검증 실패 시 원본 문서를 삭제하지 않는다", async () => {
    const d1 = { id: "log-1", ref: { id: "log-1" }, data: () => ({ id: "log-1", action: "a1", createdAt: new Date("2024-08-01") }) };
    const d2 = { id: "log-2", ref: { id: "log-2" }, data: () => ({ id: "log-2", action: "a2", createdAt: new Date("2024-08-02") }) };
    mockDocs = [d1, d2];

    mockStoragePut.mockResolvedValueOnce({ key: "auditLogs/2024-08/obj.ndjson", url: "https://r2/obj" });
    mockStorageGetObject.mockResolvedValueOnce({ stream: JSON.stringify({ id: "log-1", action: "a1" }) + "\n" });

    const res = await archiveAuditLogsOlderThan(365, { maxRounds: 1, batchSize: 500 });
    expect(res.archived).toBe(0);
    expect(res.deleted).toBe(0);
    expect(res.skipped).toBe(2);
    expect(mockBatchDelete).not.toHaveBeenCalled();
    expect(mockBatchCommit).not.toHaveBeenCalled();
  });

  it("(d) storagePut 예외 시 삭제 0: 업로드 실패 시 안전하게 건너뛰고 문서를 보호한다", async () => {
    const d1 = { id: "log-err-1", ref: { id: "log-err-1" }, data: () => ({ id: "log-err-1", createdAt: new Date("2024-08-01") }) };
    mockDocs = [d1];
    mockStoragePut.mockRejectedValueOnce(new Error("R2 Connection Refused"));

    const res = await archiveAuditLogsOlderThan(365, { maxRounds: 1, batchSize: 500 });
    expect(res.archived).toBe(0);
    expect(res.deleted).toBe(0);
    expect(res.skipped).toBe(1);
    expect(mockBatchDelete).not.toHaveBeenCalled();
    expect(mockBatchCommit).not.toHaveBeenCalled();
  });

  it("(e) retention_runs 기록 필드: 아카이브 실행 결과가 정확히 기록된다", async () => {
    const d1 = { id: "log-run-1", ref: { id: "log-run-1" }, data: () => ({ id: "log-run-1", createdAt: new Date("2024-08-01") }) };
    mockDocs = [d1];

    mockStoragePut.mockResolvedValueOnce({ key: "auditLogs/2024-08/obj.ndjson", url: "https://r2/obj" });
    mockStorageGetObject.mockResolvedValueOnce({
      stream: serializeAuditLine({ id: "log-run-1", createdAt: new Date("2024-08-01") }) + "\n",
    });

    const res = await archiveAuditLogsOlderThan(365, { maxRounds: 1, batchSize: 500 });
    expect(res.archived).toBe(1);
    expect(res.deleted).toBe(1);
    expect(mockDocSet).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "audit_logs_archive",
        retentionDays: 365,
        planned: 1,
        skipped: 0,
        objectsCount: 1,
        triggeredBy: "cron:archive-audit-logs",
      }),
      { merge: true }
    );
  });

});
