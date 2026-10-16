import { describe, it, expect, vi, beforeEach } from "vitest";

const getCalls = {
  promotionRules: 0,
  productCompatibilityRules: 0,
};
const limitCalls: number[] = [];

vi.mock("@upstash/redis", () => ({
  Redis: class {
    async get() { return null; }
    async set() {}
    async del() {}
    async sadd() {}
    async smembers() { return []; }
  },
}));

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      collection: (colName: string) => {
        const queryObj = () => ({
          orderBy: () => queryObj(),
          where: () => queryObj(),
          limit: (n: number) => {
            limitCalls.push(n);
            return queryObj();
          },
          get: async () => {
            if (colName === "promotionRules") getCalls.promotionRules++;
            if (colName === "productCompatibilityRules") getCalls.productCompatibilityRules++;
            return {
              docs: [],
              empty: true,
              size: 0,
            };
          },
        });
        return {
          ...queryObj(),
          doc: (_id: string) => ({
            update: vi.fn(),
            delete: vi.fn(),
          }),
        };
      },
    },
    getFirestoreDb: () => ({}),
  };
});

import { growthRulesRouter } from "./routers/growthRules.js";
import { listPromotionRules, updatePromotionRule } from "./db/business.rules.js";
import { _resetMemoryPublicReadCache } from "./db/publicReadCache.js";

describe("FX1: growthRules caching and query limit", () => {
  beforeEach(() => {
    _resetMemoryPublicReadCache();
    getCalls.promotionRules = 0;
    getCalls.productCompatibilityRules = 0;
    limitCalls.length = 0;
  });

  it("growthRules.public 두 번 호출 시 Firestore get 1회 (cachedPublicRead 동작)", async () => {
    const caller = growthRulesRouter.createCaller({} as any);
    const first = await caller.public();
    const second = await caller.public();

    expect(first).toBeDefined();
    expect(second).toEqual(first);
    expect(getCalls.promotionRules).toBe(1);
  });

  it("listPromotionRules 쿼리에 limit(200)이 걸림", async () => {
    await listPromotionRules();
    expect(limitCalls).toContain(200);
  });

  it("프로모션 수정 시 캐시 무효화되어 다음 public 호출에서 Firestore get 재실행", async () => {
    const caller = growthRulesRouter.createCaller({} as any);
    await caller.public();
    expect(getCalls.promotionRules).toBe(1);

    await updatePromotionRule("rule-1", { status: "paused" });

    await caller.public();
    expect(getCalls.promotionRules).toBe(2);
  });
});
