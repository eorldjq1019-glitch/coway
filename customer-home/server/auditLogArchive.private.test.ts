import { Timestamp } from "firebase-admin/firestore";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { archiveAuditLogsOlderThan } from "./db/auditLogArchive.js";

const mockBatchDelete = vi.fn();
const mockBatchCommit = vi.fn().mockResolvedValue(undefined);
const mockUpdate = vi.fn().mockResolvedValue(undefined);
const mockAdd = vi.fn().mockResolvedValue({ id: "run-archive-1", update: mockUpdate });
const mockStoragePut = vi.fn();
const mockStorageGetObject = vi.fn();
let mockDocs: any[] = [];

vi.mock("./storage.js", () => ({
  storagePut: (...args: any[]) => mockStoragePut(...args),
  storageGetObject: (...args: any[]) => mockStorageGetObject(...args),
}));

const privateStore = new Map<string, Buffer>();
const mockPrivatePut = vi.fn(async (key: string, data: any, _type?: string, _opts?: any) => {
  const buf = Buffer.isBuffer(data) ? data : Buffer.from(data);
  privateStore.set(key, buf);
  return { key };
});
const mockPrivateGetObject = vi.fn(async (key: string) => {
  if (!privateStore.has(key)) return null;
  return { stream: privateStore.get(key) };
});

vi.mock("./storagePrivate.js", () => ({
  privatePut: (...args: any[]) => mockPrivatePut(...args),
  privateGetObject: (...args: any[]) => mockPrivateGetObject(...args),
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

describe("auditLogArchive.private: Private R2 Bucket Migration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    archiveLeaseMap.clear();
    privateStore.clear();
    mockDocs = [];
    mockAdd.mockResolvedValue({ id: "run-archive-1", update: mockUpdate });
    mockBatchCommit.mockResolvedValue(undefined);
    mockPrivateGetObject.mockImplementation(async (key: string) => {
      if (!privateStore.has(key)) return null;
      return { stream: privateStore.get(key) };
    });
  });

  it("P1 보관 파일은 비공개 버킷에만 쓴다", async () => {
    const d1 = {
      id: "log-p1-1",
      ref: { id: "log-p1-1" },
      data: () => ({ id: "log-p1-1", action: "export.read", createdAt: new Date("2024-08-01T00:00:00.000Z") }),
    };
    const d2 = {
      id: "log-p1-2",
      ref: { id: "log-p1-2" },
      data: () => ({ id: "log-p1-2", action: "lead.update", createdAt: new Date("2024-08-02T00:00:00.000Z") }),
    };
    mockDocs = [d1, d2];

    const res = await archiveAuditLogsOlderThan(365);
    expect(mockPrivatePut).toHaveBeenCalledTimes(1);
    expect(mockPrivatePut.mock.calls[0][0].startsWith("auditLogs/")).toBe(true);
    expect(mockPrivatePut.mock.calls[0][3]).toEqual({ exactKey: true });
    expect(mockStoragePut).toHaveBeenCalledTimes(0);
    expect(mockStorageGetObject).toHaveBeenCalledTimes(0);
    expect(res.archived).toBe(2);
  });

  it("P2 비공개 읽기 결과가 없으면 원본을 지우지 않는다", async () => {
    const d1 = {
      id: "log-p2-1",
      ref: { id: "log-p2-1" },
      data: () => ({ id: "log-p2-1", action: "export.read", createdAt: new Date("2024-08-01T00:00:00.000Z") }),
    };
    const d2 = {
      id: "log-p2-2",
      ref: { id: "log-p2-2" },
      data: () => ({ id: "log-p2-2", action: "lead.update", createdAt: new Date("2024-08-02T00:00:00.000Z") }),
    };
    mockDocs = [d1, d2];
    mockPrivateGetObject.mockResolvedValueOnce(null);

    const res = await archiveAuditLogsOlderThan(365);
    expect(res.deleted).toBe(0);
    expect(mockBatchDelete).toHaveBeenCalledTimes(0);
  });
});
