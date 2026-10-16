import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Call trackers
const invalidateCalls: string[] = [];
const deleteStaleCalls: string[] = [];
const whereCalls: [string, any, any][] = [];
const orderByCalls: [string, string | undefined][] = [];
const limitCalls: number[] = [];
const docGetCalls: string[] = [];
let mockListPromotionRulesArg: any = null;
let firestorePromotionRulesGetCount = 0;

const redisStore = new Map<string, any>();

// Mocks
vi.mock("@upstash/redis", () => ({
  Redis: class {
    async get(key: string) {
      const v = redisStore.get(key);
      if (v === undefined || v === null) return null;
      return JSON.parse(JSON.stringify(v));
    }
    async set(key: string, val: any) {
      redisStore.set(key, val);
      return "OK";
    }
    async del(key: string) {
      redisStore.delete(key);
    }
    async sadd() {}
    async smembers() { return []; }
  },
}));

vi.mock("./db/publicReadCache.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db/publicReadCache.js")>();
  return {
    ...actual,
    invalidatePublicRead: vi.fn(async (tag: string) => {
      invalidateCalls.push(tag);
      return actual.invalidatePublicRead(tag);
    }),
    deletePublicReadStale: vi.fn(async (key: string) => {
      deleteStaleCalls.push(key);
      return actual.deletePublicReadStale(key);
    }),
  };
});

let mockPromotionRulesData: any[] = [];
let mockCompatibilityRulesData: any[] = [];

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      collection: (colName: string) => {
        const queryChain = (wheres: any[], orderBys: any[], limits: number[]) => ({
          where: (f: string, op: any, val: any) => {
            whereCalls.push([f, op, val]);
            return queryChain([...wheres, [f, op, val]], orderBys, limits);
          },
          orderBy: (f: string, dir?: string) => {
            orderByCalls.push([f, dir]);
            return queryChain(wheres, [...orderBys, [f, dir]], limits);
          },
          limit: (n: number) => {
            limitCalls.push(n);
            return queryChain(wheres, orderBys, [...limits, n]);
          },
          get: async () => {
            if (colName === "promotionRules") firestorePromotionRulesGetCount++;
            let items = colName === "promotionRules" ? [...mockPromotionRulesData] : [...mockCompatibilityRulesData];
            for (const [f, op, val] of wheres) {
              if (op === "==") {
                items = items.filter((it) => it.data[f] === val);
              }
            }
            if (limits.length > 0) {
              items = items.slice(0, limits[limits.length - 1]);
            }
            return {
              docs: items.map((it) => ({
                id: it.id,
                exists: it.exists !== false,
                data: () => it.data,
              })),
              empty: items.length === 0,
              size: items.length,
            };
          },
        });

        return {
          ...queryChain([], [], []),
          doc: (id: string) => ({
            get: async () => {
              docGetCalls.push(id);
              const items = colName === "promotionRules" ? mockPromotionRulesData : mockCompatibilityRulesData;
              const found = items.find((it) => it.id === id);
              if (!found || found.exists === false) {
                return { exists: false, id, data: () => undefined };
              }
              return { exists: true, id: found.id, data: () => found.data };
            },
            update: vi.fn(async () => undefined),
            delete: vi.fn(async () => undefined),
          }),
          add: vi.fn(async () => ({ id: "new-id" })),
        };
      },
    },
    getFirestoreDb: () => ({}),
  };
});

vi.mock("./db.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db.js")>();
  return {
    ...actual,
    listPromotionRules: vi.fn(async (opts?: any) => {
      mockListPromotionRulesArg = opts;
      return actual.listPromotionRules(opts);
    }),
  };
});

import { ENV } from "./_core/env.js";
import { growthRulesRouter } from "./routers/growthRules.js";
import {
  listPromotionRules,
  createPromotionRule,
  updatePromotionRule,
  createProductCompatibilityRule,
  updateProductCompatibilityRule,
} from "./db/business.rules.js";
import { _resetMemoryPublicReadCache } from "./db/publicReadCache.js";

const publicCaller = () => growthRulesRouter.createCaller({} as any);

describe("FX1B: promotion & compatibility rules public cache corrections", () => {
  beforeEach(() => {
    ENV.upstashRedisRestUrl = "https://mock.upstash.io";
    ENV.upstashRedisRestToken = "mock-token";
    _resetMemoryPublicReadCache();
    redisStore.clear();
    invalidateCalls.length = 0;
    deleteStaleCalls.length = 0;
    whereCalls.length = 0;
    orderByCalls.length = 0;
    limitCalls.length = 0;
    docGetCalls.length = 0;
    mockListPromotionRulesArg = null;
    firestorePromotionRulesGetCount = 0;
    mockPromotionRulesData = [];
    mockCompatibilityRulesData = [];
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("create/updateProductCompatibilityRule -> invalidatePublicRead('growth') 각 1회", async () => {
    await createProductCompatibilityRule({
      name: "Rule A",
      ruleType: "compatible",
      productIds: ["p1", "p2"],
      message: "호환 가능",
      active: 1,
      createdBy: "admin-1",
    });
    expect(invalidateCalls).toContain("growth");
    expect(invalidateCalls.filter((c) => c === "growth").length).toBe(1);

    await updateProductCompatibilityRule("rule-1", { active: 0 });
    expect(invalidateCalls.filter((c) => c === "growth").length).toBe(2);
  });

  it("4개 쓰기 함수 각각 deletePublicReadStale 0회 + invalidatePublicRead('growth') 1회", async () => {
    await createPromotionRule({
      name: "Promo 1",
      status: "active",
      priority: 1,
      conditionsJson: {},
      benefitJson: {},
      createdBy: "admin-1",
    });
    expect(deleteStaleCalls.length).toBe(0);
    expect(invalidateCalls.filter((c) => c === "growth").length).toBe(1);

    await updatePromotionRule("promo-1", { status: "paused" });
    expect(deleteStaleCalls.length).toBe(0);
    expect(invalidateCalls.filter((c) => c === "growth").length).toBe(2);

    await createProductCompatibilityRule({
      name: "Rule 1",
      ruleType: "compatible",
      productIds: ["p1"],
      message: "호환",
      active: 1,
      createdBy: "admin-1",
    });
    expect(deleteStaleCalls.length).toBe(0);
    expect(invalidateCalls.filter((c) => c === "growth").length).toBe(3);

    await updateProductCompatibilityRule("rule-1", { message: "수정" });
    expect(deleteStaleCalls.length).toBe(0);
    expect(invalidateCalls.filter((c) => c === "growth").length).toBe(4);
  });

  it("listPromotionRules({ activeOnly: true }) -> where('status','==','active') 와 limit 호출, orderBy 0회", async () => {
    await listPromotionRules({ activeOnly: true });
    expect(whereCalls).toEqual([["status", "==", "active"]]);
    expect([50, 200]).toContain(limitCalls[0]);
    expect(orderByCalls.length).toBe(0);
  });

  it("listPromotionRules({ id: 'x' }) -> doc('x').get() 1회, 없는 문서 -> []", async () => {
    const emptyRes = await listPromotionRules({ id: "missing-x" });
    expect(docGetCalls).toContain("missing-x");
    expect(emptyRes).toEqual([]);

    mockPromotionRulesData = [
      {
        id: "found-x",
        exists: true,
        data: { name: "Found Promo", status: "active", priority: 1, createdBy: "adm" },
      },
    ];
    const foundRes = await listPromotionRules({ id: "found-x" });
    expect(foundRes.length).toBe(1);
    expect(foundRes[0].id).toBe("found-x");
    expect(foundRes[0].name).toBe("Found Promo");
  });

  it("public 이 listPromotionRules 를 { activeOnly: true } 로 부른다", async () => {
    await publicCaller().public();
    expect(mockListPromotionRulesArg).toEqual({ activeOnly: true });
  });

  it("public 캐시: 같은 캐시 값으로 두 번 호출 시 Firestore 재조회 없이 시간 판정 반영", async () => {
    vi.useFakeTimers();
    const base = new Date("2026-10-16T12:00:00.000Z").getTime();
    vi.setSystemTime(base);

    mockPromotionRulesData = [
      {
        id: "future-p",
        exists: true,
        data: {
          name: "미래 프로모션",
          status: "active",
          priority: 10,
          startsAt: new Date(base + 60_000), // 지금 + 1분 시작
          endsAt: new Date(base + 300_000),  // 지금 + 5분 종료
          benefitJson: { message: "미래 혜택" },
          conditionsJson: { productIds: ["prod-future"] },
          createdBy: "secret-admin",
        },
      },
      {
        id: "ending-p",
        exists: true,
        data: {
          name: "종료임박 프로모션",
          status: "active",
          priority: 20,
          startsAt: new Date(base - 60_000), // 1분 전 시작
          endsAt: new Date(base + 60_000),  // 지금 + 1분 종료
          benefitJson: { message: "종료 혜택" },
          conditionsJson: { productIds: ["prod-ending"] },
          createdBy: "secret-admin",
        },
      },
    ];

    // 1차 호출: base 시점
    const res1 = await publicCaller().public();
    expect(firestorePromotionRulesGetCount).toBe(1);
    expect(res1.promotions.map((p) => p.id)).toEqual(["ending-p"]);

    // 2분 뒤로 시간 전진: startsAt <= now < endsAt 판정 변화
    vi.setSystemTime(base + 120_000);

    // 2차 호출: Firestore 재조회 없이 캐시에서 최신 now 기준 판정
    const res2 = await publicCaller().public();
    expect(firestorePromotionRulesGetCount).toBe(1); // 재조회 없음!
    expect(res2.promotions.map((p) => p.id)).toEqual(["future-p"]);
  });

  it("Redis 왕복: Redis 목이 JSON 왕복 후 메모리 비워도 숫자 시각으로 판정 정상 동작", async () => {
    vi.useFakeTimers();
    const base = new Date("2026-10-16T12:00:00.000Z").getTime();
    vi.setSystemTime(base);

    mockPromotionRulesData = [
      {
        id: "promo-redis",
        exists: true,
        data: {
          name: "레디스 프로모션",
          status: "active",
          priority: 5,
          startsAt: new Date(base + 60_000), // 1분 뒤 시작
          endsAt: new Date(base + 180_000), // 3분 뒤 종료
          benefitJson: { message: "레디스 혜택" },
          conditionsJson: { productIds: ["p-redis"] },
          createdBy: "secret",
        },
      },
    ];

    // 1. 첫 로더 실행으로 Redis에 저장됨
    await publicCaller().public();

    // Redis 저장본 검증: startsAtMs 가 number 타입으로 직렬화 저장됨
    const rawInRedis = redisStore.get("pub:v1:growth:public");
    expect(rawInRedis).toBeDefined();
    const parsedRedis = typeof rawInRedis === "string" ? JSON.parse(rawInRedis) : rawInRedis;
    expect(typeof parsedRedis.promotions[0].startsAtMs).toBe("number");
    expect(typeof parsedRedis.promotions[0].endsAtMs).toBe("number");
    expect(parsedRedis.promotions[0].startsAtMs).toBe(base + 60_000);

    // 2. 메모리 캐시만 비움
    _resetMemoryPublicReadCache();

    // 3. 2분 뒤로 이동 -> Redis로부터 불러와 판정
    vi.setSystemTime(base + 120_000);
    const resAfterRedis = await publicCaller().public();
    expect(resAfterRedis.promotions.map((p) => p.id)).toEqual(["promo-redis"]);

    // 4. 4분 뒤로 이동 (종료 이후) -> Redis로부터 불러와 종료 판정
    _resetMemoryPublicReadCache();
    vi.setSystemTime(base + 240_000);
    const resEnded = await publicCaller().public();
    expect(resEnded.promotions.map((p) => p.id)).toEqual([]);
  });

  it("정렬: 활성 3건 (priority 2 / 1·옛날 / 1·최근) -> 응답 순서 [1·최근, 1·옛날, 2]", async () => {
    const now = Date.now();
    mockPromotionRulesData = [
      {
        id: "p2",
        exists: true,
        data: {
          name: "P2",
          status: "active",
          priority: 2,
          createdAt: new Date(now - 10_000),
          benefitJson: { message: "m" },
          conditionsJson: {},
        },
      },
      {
        id: "p1-old",
        exists: true,
        data: {
          name: "P1 Old",
          status: "active",
          priority: 1,
          createdAt: new Date(now - 20_000),
          benefitJson: { message: "m" },
          conditionsJson: {},
        },
      },
      {
        id: "p1-recent",
        exists: true,
        data: {
          name: "P1 Recent",
          status: "active",
          priority: 1,
          createdAt: new Date(now - 5_000),
          benefitJson: { message: "m" },
          conditionsJson: {},
        },
      },
    ];

    const res = await publicCaller().public();
    expect(res.promotions.map((p) => p.id)).toEqual(["p1-recent", "p1-old", "p2"]);
  });

  it("응답 JSON 에 startsAtMs·endsAtMs·createdBy 없음", async () => {
    mockPromotionRulesData = [
      {
        id: "p-clean",
        exists: true,
        data: {
          name: "Clean Promo",
          status: "active",
          priority: 1,
          startsAt: new Date(Date.now() - 1000),
          endsAt: new Date(Date.now() + 10000),
          createdBy: "super-secret-user",
          benefitJson: { message: "혜택" },
          conditionsJson: { productIds: ["p1"] },
        },
      },
    ];

    const res = await publicCaller().public();
    const str = JSON.stringify(res);
    expect(str).not.toContain("startsAtMs");
    expect(str).not.toContain("endsAtMs");
    expect(str).not.toContain("createdBy");
    expect(str).not.toContain("super-secret-user");
  });
});
