import { describe, expect, it, vi, beforeEach } from "vitest";
import { isMissingIndexError, withIndexFallback } from "./db/indexFallback.js";

const queryCalls: string[] = [];
let simulateMissingIndex = false;

const activeDocs = [
  { id: "job-1", data: () => ({ status: "scheduled", scheduledAt: new Date(), templateKey: "thank_you", channel: "sms", consultationId: "c1" }) },
];
const finishedDocs = [
  { id: "job-2", data: () => ({ status: "sent", scheduledAt: new Date(), templateKey: "reminder", channel: "sms" }) },
];
const legacyDocs = [
  { id: "job-legacy", data: () => ({ status: "ready", scheduledAt: new Date(), templateKey: "no_response", channel: "sms" }) },
];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    getAll: async () => [{ exists: true, id: "c1", data: () => ({ name: "홍길동" }) }],
    collection: (colName: string) => {
      if (colName === "messageJobs") {
        return {
          where: (field: string, op: string, values: string[]) => {
            queryCalls.push(`where:${field}:${op}:${Array.isArray(values) ? values.join(",") : values}`);
            return {
              orderBy: (orderField: string, direction: string) => {
                queryCalls.push(`orderBy:${orderField}:${direction}`);
                return {
                  limit: (lim: number) => {
                    queryCalls.push(`limit:${lim}`);
                    return {
                      get: async () => {
                        if (simulateMissingIndex) {
                          const err = new Error("The query requires an index. You can create it here: https://...");
                          (err as any).code = 9;
                          throw err;
                        }
                        if (Array.isArray(values) && values.includes("draft")) {
                          return { docs: activeDocs };
                        }
                        return { docs: finishedDocs };
                      },
                    };
                  },
                };
              },
            };
          },
          orderBy: (orderField: string, direction: string) => {
            queryCalls.push(`legacy:orderBy:${orderField}:${direction}`);
            return {
              limit: (lim: number) => {
                queryCalls.push(`legacy:limit:${lim}`);
                return {
                  get: async () => ({ docs: legacyDocs }),
                };
              },
            };
          },
        };
      }
      return {
        doc: (id: string) => ({ id }),
      } as any;
    },
  },
}));

import { listMessageQueue } from "./db/partnerMessaging.js";

describe("FX-U3: Firestore 색인 폴백 및 질의 복원력 검증", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    queryCalls.length = 0;
    simulateMissingIndex = false;
  });

  describe("isMissingIndexError", () => {
    it("code 9 또는 '9' 또는 'FAILED_PRECONDITION' 일 때 true 반환", () => {
      expect(isMissingIndexError({ code: 9 })).toBe(true);
      expect(isMissingIndexError({ code: "9" })).toBe(true);
      expect(isMissingIndexError({ code: "FAILED_PRECONDITION" })).toBe(true);
      expect(isMissingIndexError({ status: 9 })).toBe(true);
    });

    it("메시지에 'requires an index' 또는 'FAILED_PRECONDITION' 포함 시 true 반환", () => {
      expect(isMissingIndexError(new Error("The query requires an index."))).toBe(true);
      expect(isMissingIndexError({ message: "9 FAILED_PRECONDITION: query requires an index" })).toBe(true);
      expect(isMissingIndexError("FAILED_PRECONDITION error string")).toBe(true);
    });

    it("일반 오류 또는 누락 시 false 반환", () => {
      expect(isMissingIndexError(new Error("Not found"))).toBe(false);
      expect(isMissingIndexError({ code: 5, message: "NOT_FOUND" })).toBe(false);
      expect(isMissingIndexError(null)).toBe(false);
      expect(isMissingIndexError(undefined)).toBe(false);
    });
  });

  describe("withIndexFallback", () => {
    it("primary 성공 시 primary 결과 반환 및 fallback 미호출", async () => {
      const primary = vi.fn().mockResolvedValue("primary-result");
      const fallback = vi.fn().mockResolvedValue("fallback-result");
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      const result = await withIndexFallback(primary, fallback, "test.stage");

      expect(result).toBe("primary-result");
      expect(primary).toHaveBeenCalledTimes(1);
      expect(fallback).not.toHaveBeenCalled();
      expect(warnSpy).not.toHaveBeenCalled();
      warnSpy.mockRestore();
    });

    it("primary 색인 없음(code 9) 오류 시 console.warn(stage) 후 fallback 결과 반환", async () => {
      const primaryErr = Object.assign(new Error("Index missing"), { code: 9 });
      const primary = vi.fn().mockRejectedValue(primaryErr);
      const fallback = vi.fn().mockResolvedValue("fallback-result");
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      const result = await withIndexFallback(primary, fallback, "test.stage");

      expect(result).toBe("fallback-result");
      expect(primary).toHaveBeenCalledTimes(1);
      expect(fallback).toHaveBeenCalledTimes(1);
      expect(warnSpy).toHaveBeenCalledWith("test.stage");
      warnSpy.mockRestore();
    });

    it("primary 기타 오류 발생 시 fallback 호출 없이 오류 그대로 throw", async () => {
      const primaryErr = new Error("Permission denied");
      const primary = vi.fn().mockRejectedValue(primaryErr);
      const fallback = vi.fn().mockResolvedValue("fallback-result");
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      await expect(withIndexFallback(primary, fallback, "test.stage")).rejects.toThrow("Permission denied");
      expect(fallback).not.toHaveBeenCalled();
      expect(warnSpy).not.toHaveBeenCalled();
      warnSpy.mockRestore();
    });
  });

  describe("listMessageQueue with fake firestore", () => {
    it("primary 경로: status in 처리 상태(asc) + 보낸·취소 20건(desc) 질의를 호출하고 합쳐 반환", async () => {
      const queue = await listMessageQueue(100);

      expect(queue.length).toBe(2);
      expect(queue.map((q) => q.id)).toEqual(["job-1", "job-2"]);

      // 처리 상태 질의 (where status in ...)
      const activeCall = queryCalls.find((c) => c.includes("where:status:in:draft,scheduled,ready,sending,failed"));
      expect(activeCall).toBeDefined();
      const activeOrder = queryCalls.find((c) => c === "orderBy:scheduledAt:asc");
      expect(activeOrder).toBeDefined();

      // 보낸·취소 20건 질의 (where status in sent,cancelled ...)
      const finishedCall = queryCalls.find((c) => c.includes("where:status:in:sent,cancelled"));
      expect(finishedCall).toBeDefined();
      const finishedOrder = queryCalls.find((c) => c === "orderBy:scheduledAt:desc");
      expect(finishedOrder).toBeDefined();
      const finishedLimit = queryCalls.find((c) => c === "limit:20");
      expect(finishedLimit).toBeDefined();
    });

    it("fallback 경로: primary 가 code 9(색인 부재)로 실패하면 기존 질의(legacy) 호출", async () => {
      simulateMissingIndex = true;
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      const queue = await listMessageQueue(150);

      expect(queue.length).toBe(1);
      expect(queue[0].id).toBe("job-legacy");
      expect(warnSpy).toHaveBeenCalledWith("partnerMessaging.queue");

      // legacy 질의 호출 확인
      const legacyOrder = queryCalls.find((c) => c === "legacy:orderBy:scheduledAt:asc");
      expect(legacyOrder).toBeDefined();
      const legacyLimit = queryCalls.find((c) => c === "legacy:limit:150");
      expect(legacyLimit).toBeDefined();

      warnSpy.mockRestore();
    });
  });
});
