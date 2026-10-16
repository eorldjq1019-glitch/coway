import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  cachedPublicRead,
  _resetMemoryPublicReadCache,
} from "./db/publicReadCache.js";
import {
  setRedisCatalogCache,
  getMemoryCatalogCache,
  setMemoryCatalogCache,
  _resetMemoryCatalogCache,
} from "./db/catalogCache.js";
import {
  checkFirestoreHealthCached,
  resetFirestoreHealthCacheForTest,
} from "./_core/health.js";
import { moderateReview } from "./db/storeReviewSubmit.js";
import { deleteReview } from "./db/storeReviews.js";
import { pullSnapshot, deleteSnapshot } from "./db/supabaseSnapshots.js";
import { flushPublicCache } from "../scripts/flush-public-cache.mjs";
import { ENV } from "./_core/env.js";
vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(),
  },
}));
import { firestore } from "./_core/firestore.js";

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(),
  },
}));

// Mock Supabase module
let mockConfigured = true;
vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => mockConfigured,
  getSupabaseClient: () => ({
    from: () => ({
      upsert: vi.fn().mockResolvedValue({ data: [{}], error: null }),
    }),
  }),
}));

// Mock Redis
const redisStore = new Map<string, any>();
const redisCalls = {
  set: [] as Array<{ key: string; value: any; opts?: any }>,
  del: [] as string[],
  sadd: [] as Array<{ key: string; member: any }>,
  srem: [] as Array<{ key: string; member: any }>,
  smembers: [] as string[],
};

vi.mock("@upstash/redis", () => {
  return {
    Redis: class {
      constructor() {}
      async get(key: string) {
        return redisStore.get(key) ?? null;
      }
      async set(key: string, value: any, opts?: any) {
        redisCalls.set.push({ key, value, opts });
        redisStore.set(key, value);
        return "OK";
      }
      async del(key: string) {
        redisCalls.del.push(key);
        redisStore.delete(key);
        return 1;
      }
      async sadd(key: string, member: any) {
        redisCalls.sadd.push({ key, member });
        return 1;
      }
      async srem(key: string, member: any) {
        redisCalls.srem.push({ key, member });
        return 1;
      }
      async smembers(key: string) {
        redisCalls.smembers.push(key);
        return ["item1", "item2"];
      }
    },
  };
});

describe("FX2A Tests", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    mockConfigured = true;
    _resetMemoryPublicReadCache();
    _resetMemoryCatalogCache();
    resetFirestoreHealthCacheForTest();
    redisStore.clear();
    redisCalls.set = [];
    redisCalls.del = [];
    redisCalls.sadd = [];
    redisCalls.srem = [];
    redisCalls.smembers = [];

    ENV.supabaseUrl = "https://mock.supabase.co";
    ENV.supabaseServiceRoleKey = "mock-service-role-key";
    ENV.upstashRedisRestUrl = "https://mock.upstash.io";
    ENV.upstashRedisRestToken = "mock-token";
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.useRealTimers();
  });

  it("1. 기본 redisSec 21600 으로 set 됨", async () => {
    await cachedPublicRead("reviews:recent", async () => [{ id: "r1" }]);
    const setCall = redisCalls.set.find((c) => c.key === "pub:v1:reviews:recent");
    expect(setCall).toBeDefined();
    expect(setCall?.opts).toEqual({ ex: 21600 });
  });

  it("2. 카탈로그 Redis ex 21600 · 메모리 60초", async () => {
    const dummyCatalog = [{ id: "prod-1", name: "아이콘", version: 1 } as any];
    await setRedisCatalogCache(dummyCatalog);
    const catalogSet = redisCalls.set.find((c) => c.key === "catalog:v1");
    expect(catalogSet).toBeDefined();
    expect(catalogSet?.opts).toEqual({ ex: 21600 });

    vi.useFakeTimers();
    setMemoryCatalogCache(dummyCatalog);
    expect(getMemoryCatalogCache()).toEqual(dummyCatalog);

    // 59초 후 여전히 메모리 캐시 유효
    vi.advanceTimersByTime(59_000);
    expect(getMemoryCatalogCache()).toEqual(dummyCatalog);

    // 61초 후 만료
    vi.advanceTimersByTime(2_000);
    expect(getMemoryCatalogCache()).toBeNull();
  });

  it("3. health 60초 안 두 번 호출 시 Firestore get 1회, 61초 뒤 2회", async () => {
    vi.useFakeTimers();
    let getCallCount = 0;
    const mockCollection = vi.spyOn(firestore, "collection").mockReturnValue({
      limit: () => ({
        get: vi.fn().mockImplementation(async () => {
          getCallCount++;
          return { docs: [] };
        }),
      }),
    } as any);

    // 1회차 호출 -> Firestore get 1회
    const res1 = await checkFirestoreHealthCached();
    expect(res1).toBe("ok");
    expect(getCallCount).toBe(1);

    // 30초 후 2회차 호출 -> 메모리 캐시로 Firestore get 증가 없음
    vi.advanceTimersByTime(30_000);
    const res2 = await checkFirestoreHealthCached();
    expect(res2).toBe("ok");
    expect(getCallCount).toBe(1);

    // 61초 경과 (30 + 31 = 61초) -> 캐시 만료로 Firestore get 2회차 실행
    vi.advanceTimersByTime(31_000);
    const res3 = await checkFirestoreHealthCached();
    expect(res3).toBe("ok");
    expect(getCallCount).toBe(2);

    mockCollection.mockRestore();
  });

  it("4. moderateReview hide → hideReviewEverywhere 호출, approve → unhideReview 호출", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({ ok: true });
    globalThis.fetch = fetchSpy as any;

    const mockUpdate = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(firestore, "collection").mockReturnValue({
      doc: (_id: string) => ({
        get: vi.fn().mockResolvedValue({
          exists: true,
          data: () => ({ id: "rev-1", source: "own" }),
        }),
        update: mockUpdate,
      }),
    } as any);

    // 1) hide 액션 실행 -> hideReviewEverywhere
    await moderateReview("rev-1", "hide");
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ visible: false, moderation: "hidden" })
    );

    const hiddenSadd = redisCalls.sadd.find(
      (c) => c.key === "pub:v1:hidden:reviews" && c.member === "rev-1"
    );
    expect(hiddenSadd).toBeDefined();

    // 2) approve 액션 실행 -> unhideReview
    redisCalls.sadd = [];
    redisCalls.srem = [];
    fetchSpy.mockClear();

    await moderateReview("rev-1", "approve");
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ visible: true, moderation: "approved" })
    );
    const hiddenSrem = redisCalls.srem.find(
      (c) => c.key === "pub:v1:hidden:reviews" && c.member === "rev-1"
    );
    expect(hiddenSrem).toBeDefined();
  });

  it("5. deleteReview → Firestore 삭제 및 hideReviewEverywhere 호출", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({ ok: true });
    globalThis.fetch = fetchSpy as any;

    const mockDelete = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(firestore, "collection").mockReturnValue({
      doc: (_id: string) => ({
        delete: mockDelete,
      }),
    } as any);

    await deleteReview("rev-del-1");
    expect(mockDelete).toHaveBeenCalledTimes(1);

    const hiddenSadd = redisCalls.sadd.find(
      (c) => c.key === "pub:v1:hidden:reviews" && c.member === "rev-del-1"
    );
    expect(hiddenSadd).toBeDefined();
  });

  it("5-1. deleteSnapshot: HTTP 200 → true, HTTP 500 → false", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, status: 200 } as any);
    const resOk = await deleteSnapshot("test-key");
    expect(resOk).toBe(true);

    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 500 } as any);
    const resFail = await deleteSnapshot("test-key");
    expect(resFail).toBe(false);
  });

  it("6. pullSnapshot: 8일 전 → null, 1일 전 → payload, catalog 3일 전 → null", async () => {
    const now = Date.now();

    // 8일 전 데이터 -> null (7일 초과)
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        {
          payload: { msg: "old" },
          updated_at: new Date(now - 8 * 24 * 60 * 60 * 1000).toISOString(),
        },
      ],
    } as any);
    const res8d = await pullSnapshot("general:key");
    expect(res8d).toBeNull();

    // 1일 전 데이터 -> payload 반환 (7일 이내)
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        {
          payload: { msg: "fresh" },
          updated_at: new Date(now - 1 * 24 * 60 * 60 * 1000).toISOString(),
        },
      ],
    } as any);
    const res1d = await pullSnapshot("general:key");
    expect(res1d).toEqual({ msg: "fresh" });

    // catalog 3일 전 데이터 -> null (2일 초과)
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        {
          payload: [{ id: "cat-1" }],
          updated_at: new Date(now - 3 * 24 * 60 * 60 * 1000).toISOString(),
        },
      ],
    } as any);
    const resCat3d = await pullSnapshot("catalog");
    expect(resCat3d).toBeNull();

    // catalog 1일 전 데이터 -> payload 반환 (2일 이내)
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        {
          payload: [{ id: "cat-1" }],
          updated_at: new Date(now - 1 * 24 * 60 * 60 * 1000).toISOString(),
        },
      ],
    } as any);
    const resCat1d = await pullSnapshot("catalog");
    expect(resCat1d).toEqual([{ id: "cat-1" }]);
  });

  it("7. flushPublicCache: catalog:v1 및 색인 집합 멤버 키 삭제", async () => {
    const result = await flushPublicCache({
      apply: true,
      url: "https://mock.upstash.io",
      token: "mock-token",
    });
    expect(result.targetKeys).toContain("catalog:v1");
    expect(result.targetKeys).toContain("pub:v1:item1");
    expect(result.targetKeys).toContain("pub:v1:item2");
    expect(redisCalls.del).toContain("catalog:v1");
  });
});
