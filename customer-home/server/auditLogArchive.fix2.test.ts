import crypto from "crypto";
import { Timestamp } from "firebase-admin/firestore";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { archiveAuditLogsOlderThan, serializeAuditLine } from "./db/auditLogArchive.js";

const mockBatchDelete = vi.fn(), mockBatchCommit = vi.fn().mockResolvedValue(undefined);
const mockUpdate = vi.fn().mockResolvedValue(undefined);
const mockAdd = vi.fn().mockResolvedValue({ id: "run-archive-1", update: mockUpdate });
const mockStoragePut = vi.fn(), mockStorageGetObject = vi.fn();
let mockDocs: any[] = [];

vi.mock("./storagePrivate.js", () => ({
  privatePut: (...args: any[]) => mockStoragePut(...args),
  privateGetObject: (...args: any[]) => mockStorageGetObject(...args),
  privateSignedUrl: vi.fn(),
  privateDelete: vi.fn(),
}));

const mockDocSet = vi.fn().mockResolvedValue(undefined);
const fix2LeaseMap = new Map<string, any>();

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
            get: vi.fn(async () => ({ exists: fix2LeaseMap.has(docId), data: () => fix2LeaseMap.get(docId) })),
            set: vi.fn(async (data: any) => { fix2LeaseMap.set(docId, data); }),
            delete: vi.fn(async () => { fix2LeaseMap.delete(docId); }),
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

describe("auditLogArchive: Cold Storage Migration Fix2 & Fix3 Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks(); mockDocs = [];
    fix2LeaseMap.clear();
    mockDocSet.mockResolvedValue(undefined);
    mockAdd.mockResolvedValue({ id: "run-archive-1", update: mockUpdate });
    mockBatchCommit.mockResolvedValue(undefined);
  });

  it("A-4-(a) read-back이 필드 하나 빠진 줄을 돌려주면 삭제 0", async () => {
    const d1 = { id: "log-miss-1", ref: { id: "log-miss-1" }, data: () => ({ id: "log-miss-1", actorId: "actor-1", action: "lead.update", createdAt: new Date("2024-08-01") }) };
    mockDocs = [d1];
    mockStoragePut.mockResolvedValueOnce({ key: "auditLogs/2024-08/obj.ndjson", url: "https://r2/obj" });
    mockStorageGetObject.mockResolvedValueOnce({
      stream: JSON.stringify({ id: "log-miss-1", action: "lead.update", createdAt: new Date("2024-08-01").toISOString() }) + "\n",
    });
    const res = await archiveAuditLogsOlderThan(365, { maxRounds: 1, batchSize: 500 });
    expect(res.archived).toBe(0);
    expect(res.deleted).toBe(0);
    expect(res.skipped).toBe(1);
    expect(mockBatchDelete).not.toHaveBeenCalled();
    expect(mockBatchCommit).not.toHaveBeenCalled();
  });

  it("A-4-(b) Timestamp 나노초 포함 문서가 직렬화→파싱 후 seconds·nanos 보존", () => {
    const ts = new Timestamp(1725000000, 987654321);
    const parsed = JSON.parse(serializeAuditLine({ id: "doc-ts", createdAt: ts, action: "auth.login" }));
    expect(parsed.createdAt).toBeDefined();
    expect(parsed.createdAt._ts).toBeDefined();
    expect(parsed.createdAt._ts.seconds).toBe(1725000000);
    expect(parsed.createdAt._ts.nanos).toBe(987654321);
  });

  it("A-4-(c) 키 순서만 다른 두 입력이 같은 해시", () => {
    const lineA = serializeAuditLine({ id: "1", z: "last", a: "first", nested: { b: 2, a: 1 } });
    const lineB = serializeAuditLine({ nested: { a: 1, b: 2 }, a: "first", id: "1", z: "last" });
    expect(lineA).toBe(lineB);
    const hashA = crypto.createHash("sha256").update(lineA).digest("hex");
    const hashB = crypto.createHash("sha256").update(lineB).digest("hex");
    expect(hashA).toBe(hashB);
  });

  it("A-4-(d) pending → done 순서(스파이 호출 순서 단언)", async () => {
    const callOrder: string[] = [];
    const d1 = { id: "log-seq-1", ref: { id: "log-seq-1" }, data: () => ({ id: "log-seq-1", action: "export.read", createdAt: new Date("2024-08-01") }) };
    mockDocs = [d1];
    mockDocSet.mockImplementation(async (data: any) => {
      if (data.status) callOrder.push(`set:${data.status}`);
    });
    mockAdd.mockImplementation(async (data: any) => {
      callOrder.push(`add:${data.status}`);
      return { id: "run-seq-1" };
    });
    mockBatchCommit.mockImplementation(async () => { callOrder.push("batch.commit"); });
    mockStoragePut.mockResolvedValueOnce({ key: "auditLogs/2024-08/obj.ndjson", url: "https://r2/obj" });
    mockStorageGetObject.mockResolvedValueOnce({ stream: serializeAuditLine({ id: "log-seq-1", action: "export.read", createdAt: new Date("2024-08-01") }) + "\n" });
    const res = await archiveAuditLogsOlderThan(365, { maxRounds: 1, batchSize: 500 });
    expect(res.deleted).toBe(1);
    expect(callOrder).toEqual(["set:pending", "batch.commit", "set:done", "add:done_summary"]);
  });

  it("A-4-(e) 삭제 실패 시 delete_failed", async () => {
    const d1 = { id: "log-fail-1", ref: { id: "log-fail-1" }, data: () => ({ id: "log-fail-1", action: "a1", createdAt: new Date("2024-08-01") }) };
    mockDocs = [d1];
    let updateStatus = "";
    mockDocSet.mockImplementation(async (data: any) => {
      if (data.status) updateStatus = data.status;
    });
    mockBatchCommit.mockRejectedValueOnce(new Error("Firestore Batch Commit Error"));
    mockStoragePut.mockResolvedValueOnce({ key: "auditLogs/2024-08/obj.ndjson", url: "https://r2/obj" });
    mockStorageGetObject.mockResolvedValueOnce({ stream: serializeAuditLine({ id: "log-fail-1", action: "a1", createdAt: new Date("2024-08-01") }) + "\n" });
    await expect(archiveAuditLogsOlderThan(365, { maxRounds: 1, batchSize: 500 })).rejects.toThrow("Firestore Batch Commit Error");
    expect(updateStatus).toBe("delete_failed");
  });

  it("FIX2-1 (P1) 일반 객체의 _seconds/_nanoseconds 키 보존 및 read-back 변조 시 삭제 0", async () => {
    const parsed = JSON.parse(serializeAuditLine({ beforeJson: { _seconds: 1, _nanoseconds: 2, amount: 100 } }));
    expect(parsed.beforeJson.amount).toBe(100);
    expect(parsed.beforeJson._seconds).toBe(1);
    expect(parsed.beforeJson._nanoseconds).toBe(2);

    const d1 = { id: "log-p1-1", ref: { id: "log-p1-1" }, data: () => ({ id: "log-p1-1", beforeJson: { _seconds: 1, _nanoseconds: 2, amount: 100 }, createdAt: new Date("2024-08-01") }) };
    mockDocs = [d1];
    mockStoragePut.mockResolvedValueOnce({ key: "auditLogs/2024-08/p1.ndjson", url: "https://r2/p1" });
    mockStorageGetObject.mockResolvedValueOnce({ stream: serializeAuditLine({ id: "log-p1-1", beforeJson: { _seconds: 1, _nanoseconds: 2, amount: 200 }, createdAt: new Date("2024-08-01") }) + "\n" });
    const res = await archiveAuditLogsOlderThan(365, { maxRounds: 1, batchSize: 500 });
    expect(res.deleted).toBe(0);
    expect(res.skipped).toBe(1);
    expect(mockBatchDelete).not.toHaveBeenCalled();
    expect(mockBatchCommit).not.toHaveBeenCalled();
  });

  it("FIX2-2 (P2-4) read-back이 마지막 개행만 제거해 돌려주면 전체 해시 불일치로 삭제 0·skipped", async () => {
    const d1 = { id: "log-p2-4", ref: { id: "log-p2-4" }, data: () => ({ id: "log-p2-4", action: "export.read", createdAt: new Date("2024-08-01") }) };
    mockDocs = [d1];
    let uploadedPayload = "";
    mockStoragePut.mockImplementation(async (_key, buf) => { uploadedPayload = buf.toString("utf-8"); return { key: "auditLogs/2024-08/p2-4.ndjson", url: "https://r2/p2-4" }; });
    mockStorageGetObject.mockImplementation(async () => ({ stream: uploadedPayload.endsWith("\n") ? uploadedPayload.slice(0, -1) : uploadedPayload }));
    const res = await archiveAuditLogsOlderThan(365, { maxRounds: 1, batchSize: 500 });
    expect(res.deleted).toBe(0);
    expect(res.skipped).toBe(1);
    expect(mockBatchDelete).not.toHaveBeenCalled();
    expect(mockBatchCommit).not.toHaveBeenCalled();
  });

  it("FIX2-3 (P2-3) pending 레코드에는 확정 전 deleted·archived·processedCount 부재 단언 및 planned 단언", async () => {
    const d1 = { id: "log-p2-3", ref: { id: "log-p2-3" }, data: () => ({ id: "log-p2-3", action: "lead.update", createdAt: new Date("2024-08-01") }) };
    mockDocs = [d1];
    let pendingRecord: any = null, doneUpdateRecord: any = null;
    mockDocSet.mockImplementation(async (data: any) => {
      if (data.status === "pending") pendingRecord = data;
      if (data.status === "done") doneUpdateRecord = data;
    });
    mockStoragePut.mockResolvedValueOnce({ key: "auditLogs/2024-08/p2-3.ndjson", url: "https://r2/p2-3" });
    mockStorageGetObject.mockResolvedValueOnce({ stream: serializeAuditLine({ id: "log-p2-3", action: "lead.update", createdAt: new Date("2024-08-01") }) + "\n" });
    const res = await archiveAuditLogsOlderThan(365, { maxRounds: 1, batchSize: 500 });
    expect(res.deleted).toBe(1);
    expect(res.archived).toBe(1);
    expect(pendingRecord).not.toBeNull();
    expect(pendingRecord.status).toBe("pending");
    expect(pendingRecord.planned).toBe(1);
    expect(pendingRecord.deleted).toBeUndefined();
    expect(pendingRecord.archived).toBeUndefined();
    expect(pendingRecord.processedCount).toBeUndefined();
    expect(doneUpdateRecord).not.toBeNull();
    expect(doneUpdateRecord.status).toBe("done");
    expect(doneUpdateRecord.deleted).toBe(1);
    expect(doneUpdateRecord.archived).toBe(1);
    expect(doneUpdateRecord.processedCount).toBe(1);
  });

  it("FIX2-4 (P2-2) batch commit 성공 + update('done') 실패 시 성공 반환(deleted 1), delete_failed 미호출, console.error 1회", async () => {
    const d1 = { id: "log-p2-2", ref: { id: "log-p2-2" }, data: () => ({ id: "log-p2-2", action: "lead.delete", createdAt: new Date("2024-08-01") }) };
    mockDocs = [d1];
    const updatedStatuses: string[] = [];
    mockDocSet.mockImplementation(async (upData: any) => {
      if (upData.status) updatedStatuses.push(upData.status);
      if (upData.status === "done") throw new Error("Simulated Firestore network error on done update");
    });
    mockStoragePut.mockResolvedValueOnce({ key: "auditLogs/2024-08/p2-2.ndjson", url: "https://r2/p2-2" });
    mockStorageGetObject.mockResolvedValueOnce({ stream: serializeAuditLine({ id: "log-p2-2", action: "lead.delete", createdAt: new Date("2024-08-01") }) + "\n" });
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await archiveAuditLogsOlderThan(365, { maxRounds: 1, batchSize: 500 });
    expect(res.deleted).toBe(1);
    expect(res.archived).toBe(1);
    expect(updatedStatuses).not.toContain("delete_failed");
    expect(consoleErrorSpy).toHaveBeenCalled();
    const errorLogged = consoleErrorSpy.mock.calls.some((args) => args.some((arg) => typeof arg === "string" && arg.includes("[auditLogArchive] done 기록 실패(원본은 삭제됨)")));
    expect(errorLogged).toBe(true);
    consoleErrorSpy.mockRestore();
  });

  it("FIX3-1 (P2-1) read-back Buffer에서 EF BF BD(U+FFFD)를 FF로 치환 시 바이트 해시 불일치로 삭제 0·skipped", async () => {
    // 문자열 비교였다면 U+FFFD와 잘못된 바이트 0xFF 모두 "\uFFFD"()로 디코딩되어 통과했을 케이스. 원시 Buffer 해시로 바이트 변조 감지
    const d1 = { id: "log-u-1", ref: { id: "log-u-1" }, data: () => ({ id: "log-u-1", note: "corrupt-\uFFFD", createdAt: new Date("2024-08-01") }) };
    mockDocs = [d1];
    let uploadedBuf: Buffer | null = null;
    mockStoragePut.mockImplementation(async (_key, buf) => { uploadedBuf = buf; return { key: "auditLogs/2024-08/u.ndjson", url: "https://r2/u" }; });
    mockStorageGetObject.mockImplementation(async () => ({
      stream: Buffer.from((uploadedBuf as unknown as Buffer).toString("hex").replace("efbfbd", "ff"), "hex"),
    }));
    const res = await archiveAuditLogsOlderThan(365, { maxRounds: 1, batchSize: 500 });
    expect(res.deleted).toBe(0);
    expect(res.skipped).toBe(1);
    expect(mockBatchDelete).not.toHaveBeenCalled();
    expect(mockBatchCommit).not.toHaveBeenCalled();
  });
});
