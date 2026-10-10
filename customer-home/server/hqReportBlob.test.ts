import { describe, it, expect, vi, beforeEach } from "vitest";
import { Timestamp } from "firebase-admin/firestore";

// Ensure encryption key is available for test environment
process.env.SENSITIVE_ENVELOPE_KEY =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

const blobStore = new Map<string, any>();
const mockSet = vi.fn(async (docId: string, data: any) => {
  blobStore.set(docId, data);
});
const mockDelete = vi.fn(async (docId: string) => {
  blobStore.delete(docId);
});

const mockTxCommit = vi.fn();
const mockBatchCommit = vi.fn(async () => {});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      let hasMutated = false;
      const tx = {
        get: async (ref: any) => {
          if (hasMutated) {
            throw new Error("Firestore transactions require all reads to be executed before all writes.");
          }
          return ref.get();
        },
        delete: async (ref: any) => {
          hasMutated = true;
          return ref.delete();
        },
        set: async (ref: any, val: any) => {
          hasMutated = true;
          return ref.set(val);
        },
      };
      const res = await cb(tx);
      mockTxCommit();
      return res;
    }),
    batch: vi.fn(() => ({
      delete: vi.fn((ref: any) => {
        ref.delete();
      }),
      commit: mockBatchCommit,
    })),
    collection: vi.fn((colName: string) => {
      if (colName === "hqReportBlobs") {
        return {
          doc: vi.fn((docId: string) => ({
            id: docId,
            set: vi.fn(async (data: any) => {
              await mockSet(docId, data);
            }),
            get: vi.fn(async () => {
              const data = blobStore.get(docId);
              return {
                exists: Boolean(data),
                id: docId,
                data: () => data,
              };
            }),
            delete: vi.fn(async () => {
              await mockDelete(docId);
            }),
          })),
          where: vi.fn((field: string, op: string, val: any) => ({
            limit: vi.fn((lim: number) => ({
              get: vi.fn(async () => {
                const nowMs = val instanceof Timestamp ? val.toMillis() : new Date(val).getTime();
                const matched: any[] = [];
                for (const [id, item] of blobStore.entries()) {
                  const expMs =
                    item.expiresAt instanceof Timestamp
                      ? item.expiresAt.toMillis()
                      : new Date(item.expiresAt).getTime();
                  if (expMs < nowMs) {
                    matched.push({
                      id,
                      ref: {
                        delete: async () => {
                          blobStore.delete(id);
                        },
                      },
                    });
                  }
                  if (matched.length >= lim) break;
                }
                return {
                  empty: matched.length === 0,
                  size: matched.length,
                  docs: matched,
                };
              }),
            })),
          })),
        };
      }
      return {
        doc: vi.fn(() => ({
          set: vi.fn(async () => {}),
          get: vi.fn(async () => ({ exists: false })),
          delete: vi.fn(async () => {}),
        })),
      };
    }),
  },
}));

import {
  HQ_BLOB_MAX_BYTES,
  saveHqReportBlob,
  takeHqReportBlob,
  purgeExpiredHqReportBlobs,
} from "./db/hqReportBlob.js";
import { consumeToken, hqReportTokens } from "./routers/hqReportExport.js";

describe("hqReportBlob - encrypted Firestore storage for HQ reports", () => {
  beforeEach(() => {
    blobStore.clear();
    mockSet.mockClear();
    mockDelete.mockClear();
    mockTxCommit.mockClear();
    mockBatchCommit.mockClear();
    hqReportTokens.clear();
  });

  it("(a) 저장 문서에 원문 xlsx·base64 평문이 없고 cipherText 만 존재", async () => {
    const token = "token-sec-test-1";
    const rawContent = "RAW_SECRET_EXCEL_PAYLOAD_BYTES_2026";
    const buffer = Buffer.from(rawContent);

    await saveHqReportBlob(token, buffer, {
      filename: "test_report.xlsx",
      expiresAt: Date.now() + 600_000,
    });

    expect(blobStore.has(token)).toBe(true);
    const stored = blobStore.get(token);

    // cipherText, iv, authTag, filename, expiresAt, createdAt 확인
    expect(stored.cipherText).toBeDefined();
    expect(stored.iv).toBeDefined();
    expect(stored.authTag).toBeDefined();
    expect(stored.filename).toBe("test_report.xlsx");
    expect(stored.expiresAt).toBeInstanceOf(Timestamp);

    // last4는 저장하지 않아야 함
    expect(stored.last4).toBeUndefined();

    // 평문 문자열 및 base64 문자열이 문서에 포함되어 있지 않은지 확인
    const stringified = JSON.stringify(stored);
    expect(stringified).not.toContain(rawContent);
    expect(stringified).not.toContain(buffer.toString("base64"));
  });

  it("(b) take 후 같은 토큰의 두 번째 take 는 null (단 1회용 소비 보장)", async () => {
    const token = "token-single-use-test";
    const rawContent = "CONFIDENTIAL_DATA_SINGLE_USE";
    const buffer = Buffer.from(rawContent);

    await saveHqReportBlob(token, buffer, {
      filename: "single_use.xlsx",
      expiresAt: Date.now() + 600_000,
    });

    const firstTake = await takeHqReportBlob(token);
    expect(firstTake).not.toBeNull();
    expect(firstTake?.filename).toBe("single_use.xlsx");
    expect(firstTake?.buffer.toString()).toBe(rawContent);

    // Firestore 사본이 삭제되었는지 확인
    expect(blobStore.has(token)).toBe(false);

    // 2회차 호출은 null 반환
    const secondTake = await takeHqReportBlob(token);
    expect(secondTake).toBeNull();
  });

  it("(c) 만료 문서는 null 반환 및 즉시 삭제", async () => {
    const token = "token-expired-test";
    const buffer = Buffer.from("EXPIRED_PAYLOAD");

    // 이미 10초 전에 만료된 시점
    await saveHqReportBlob(token, buffer, {
      filename: "expired.xlsx",
      expiresAt: Date.now() - 10_000,
    });

    expect(blobStore.has(token)).toBe(true);

    const taken = await takeHqReportBlob(token);
    expect(taken).toBeNull();

    // 만료 문서는 조회 시점에 자동 삭제되어야 함
    expect(blobStore.has(token)).toBe(false);
  });

  it("(d) HQ_BLOB_MAX_BYTES 초과 시 BAD_REQUEST 에러 및 Firestore set 미호출", async () => {
    const token = "token-oversized-test";
    const hugeBuffer = Buffer.alloc(HQ_BLOB_MAX_BYTES + 1, 0x41);

    await expect(
      saveHqReportBlob(token, hugeBuffer, {
        filename: "huge.xlsx",
        expiresAt: Date.now() + 600_000,
      })
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });

    expect(mockSet).not.toHaveBeenCalled();
    expect(blobStore.has(token)).toBe(false);
  });

  it("(e) purgeExpired 가 만료분만 삭제하고 유효 문서는 보존", async () => {
    const now = new Date();

    // 1. 만료된 문서 2건
    await saveHqReportBlob("exp-1", Buffer.from("d1"), {
      filename: "exp1.xlsx",
      expiresAt: new Date(now.getTime() - 20_000),
    });
    await saveHqReportBlob("exp-2", Buffer.from("d2"), {
      filename: "exp2.xlsx",
      expiresAt: new Date(now.getTime() - 5_000),
    });

    // 2. 유효한 문서 1건
    await saveHqReportBlob("valid-1", Buffer.from("v1"), {
      filename: "valid.xlsx",
      expiresAt: new Date(now.getTime() + 600_000),
    });

    expect(blobStore.size).toBe(3);

    const deletedCount = await purgeExpiredHqReportBlobs(now);
    expect(deletedCount).toBe(2);

    expect(blobStore.has("exp-1")).toBe(false);
    expect(blobStore.has("exp-2")).toBe(false);
    expect(blobStore.has("valid-1")).toBe(true);
    expect(mockBatchCommit).toHaveBeenCalled();
  });

  it("복호화 실패 시 delete 0회 및 예외 전파 (문서 보존)", async () => {
    const token = "corrupt-blob-token";
    blobStore.set(token, {
      cipherText: "corrupted_hex_not_valid",
      iv: "bad_iv",
      authTag: "bad_tag",
      filename: "corrupt.xlsx",
      expiresAt: Timestamp.fromDate(new Date(Date.now() + 600_000)),
      createdAt: Timestamp.now(),
    });

    mockDelete.mockClear();
    mockTxCommit.mockClear();
    await expect(takeHqReportBlob(token)).rejects.toThrow();
    expect(mockDelete).toHaveBeenCalledTimes(0);
    expect(mockTxCommit).not.toHaveBeenCalled();
    expect(blobStore.has(token)).toBe(true);
  });

  it("Firestore 사본이 이미 소비된 상태에서 메모리 경로 요청 → null", async () => {
    const token = "mem-consumed-token";
    const buffer = Buffer.from("MEM_CONTENT");
    hqReportTokens.set(token, {
      filename: "test.xlsx",
      expiresAt: Date.now() + 600_000,
      buffer,
    });
    expect(blobStore.has(token)).toBe(false);

    const res = await consumeToken(token);
    expect(res).toBeNull();
  });

  it("takeHqReportBlob 이 throw 할 때는 메모리 버퍼 반환 (resilience)", async () => {
    const token = "mem-throw-token";
    const buffer = Buffer.from("MEM_CONTENT_THROW");
    hqReportTokens.set(token, {
      filename: "test.xlsx",
      expiresAt: Date.now() + 600_000,
      buffer,
    });
    blobStore.set(token, {
      cipherText: "bad",
      iv: "bad",
      authTag: "bad",
      filename: "test.xlsx",
      expiresAt: Timestamp.fromDate(new Date(Date.now() + 600_000)),
    });

    const res = await consumeToken(token);
    expect(res).not.toBeNull();
    expect(res?.buffer?.toString()).toBe("MEM_CONTENT_THROW");
  });
});
