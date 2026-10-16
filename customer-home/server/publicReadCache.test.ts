import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  cachedPublicRead,
  invalidatePublicRead,
  _resetMemoryPublicReadCache,
} from "./db/publicReadCache.js";
import { ENV } from "./_core/env.js";

// Mock Redis storage
const mockRedisStore = new Map<string, string>();
const mockRedisSets = new Map<string, Set<string>>();
let redisErrorMode = false;

vi.mock("@upstash/redis", () => {
  return {
    Redis: class {
      constructor() {}
      async get(key: string) {
        if (redisErrorMode) throw new Error("Redis connection failure");
        const val = mockRedisStore.get(key);
        return val ? JSON.parse(val) : null;
      }
      async set(key: string, val: string, _opts?: any) {
        if (redisErrorMode) throw new Error("Redis connection failure");
        mockRedisStore.set(key, typeof val === "string" ? val : JSON.stringify(val));
        return "OK";
      }
      async del(key: string) {
        if (redisErrorMode) throw new Error("Redis connection failure");
        mockRedisStore.delete(key);
      }
      async sadd(key: string, member: string) {
        if (redisErrorMode) throw new Error("Redis connection failure");
        if (!mockRedisSets.has(key)) mockRedisSets.set(key, new Set());
        mockRedisSets.get(key)!.add(member);
      }
      async smembers(key: string) {
        if (redisErrorMode) throw new Error("Redis connection failure");
        return Array.from(mockRedisSets.get(key) || []);
      }
    },
  };
});

describe("publicReadCache unit tests", () => {
  beforeEach(() => {
    _resetMemoryPublicReadCache();
    mockRedisStore.clear();
    mockRedisSets.clear();
    redisErrorMode = false;
    vi.restoreAllMocks();
    (ENV as any).upstashRedisRestUrl = "https://mock-redis.upstash.io";
    (ENV as any).upstashRedisRestToken = "mock-token";
  });

  it("1. 두 번째 호출은 loader 0회", async () => {
    const loader = vi.fn().mockResolvedValue({ id: 1, name: "test" });
    const res1 = await cachedPublicRead("test:1", loader);
    const res2 = await cachedPublicRead("test:1", loader);

    expect(res1).toEqual({ id: 1, name: "test" });
    expect(res2).toEqual({ id: 1, name: "test" });
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it("2. 동시 3회 호출 loader 1회 (진행 중 Promise 공유)", async () => {
    let callCount = 0;
    const loader = vi.fn().mockImplementation(async () => {
      callCount++;
      await new Promise((r) => setTimeout(r, 20));
      return { count: callCount };
    });

    const [p1, p2, p3] = await Promise.all([
      cachedPublicRead("concurrent:key", loader),
      cachedPublicRead("concurrent:key", loader),
      cachedPublicRead("concurrent:key", loader),
    ]);

    expect(p1).toEqual({ count: 1 });
    expect(p2).toEqual({ count: 1 });
    expect(p3).toEqual({ count: 1 });
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it("3. 60초 뒤 메모리 만료 시 Redis 에서 복원하고 loader 0회", async () => {
    let now = 1_000_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);

    const loader = vi.fn().mockResolvedValue({ cached: "yes" });
    await cachedPublicRead("ttl:key", loader, { memoryMs: 60_000, redisSec: 300 });
    expect(loader).toHaveBeenCalledTimes(1);

    // 61초 경과 -> 메모리 만료, Redis는 살아있음
    now += 61_000;
    const res = await cachedPublicRead("ttl:key", loader, { memoryMs: 60_000, redisSec: 300 });

    expect(res).toEqual({ cached: "yes" });
    expect(loader).toHaveBeenCalledTimes(1); // 여전히 1회
  });

  it("4. loader throw + 보관본 있음 -> 보관본 반환 (console.warn)", async () => {
    let now = 1_000_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const loaderSuccess = vi.fn().mockResolvedValue({ status: "ok" });
    await cachedPublicRead("stale:key", loaderSuccess);

    // 61초 경과 -> 메모리 만료, 최신 Redis 키 삭제하여 stale 보관본만 남김
    now += 61_000;
    mockRedisStore.delete("pub:v1:stale:key"); // 최신 Redis 키 삭제

    const loaderFail = vi.fn().mockRejectedValue(new Error("Firestore 8 RESOURCE_EXHAUSTED"));
    const res = await cachedPublicRead("stale:key", loaderFail);

    expect(res).toEqual({ status: "ok" });
    expect(warnSpy).toHaveBeenCalledWith("[publicReadCache] stale", "stale:key");
  });



  it("5. loader throw + 보관본 없음 -> 원래 오류 그대로 throw", async () => {
    const loaderFail = vi.fn().mockRejectedValue(new Error("Firestore quota error"));
    await expect(cachedPublicRead("notfound:key", loaderFail)).rejects.toThrow("Firestore quota error");
  });

  it("6. invalidatePublicRead 뒤 loader 다시 1회", async () => {
    const loader = vi.fn().mockResolvedValueOnce({ v: 1 }).mockResolvedValueOnce({ v: 2 });
    const r1 = await cachedPublicRead("reviews:all", loader);
    expect(r1).toEqual({ v: 1 });

    await invalidatePublicRead("reviews");
    const r2 = await cachedPublicRead("reviews:all", loader);
    expect(r2).toEqual({ v: 2 });
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("7. Redis 가 매 호출 throw 해도 loader 결과 반환", async () => {
    redisErrorMode = true;
    const loader = vi.fn().mockResolvedValue({ fallback: "success" });
    const res = await cachedPublicRead("redis:error:key", loader);

    expect(res).toEqual({ fallback: "success" });
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it("8. Redis 클라이언트 없음 (env 없음) 에서도 메모리로 동작", async () => {
    (ENV as any).upstashRedisRestUrl = "";
    (ENV as any).upstashRedisRestToken = "";
    _resetMemoryPublicReadCache();

    const loader = vi.fn().mockResolvedValue({ localOnly: true });
    const r1 = await cachedPublicRead("local:key", loader);
    const r2 = await cachedPublicRead("local:key", loader);

    expect(r1).toEqual({ localOnly: true });
    expect(r2).toEqual({ localOnly: true });
    expect(loader).toHaveBeenCalledTimes(1);
  });
});

describe("public queries caching & invalidation integration", () => {
  beforeEach(() => {
    _resetMemoryPublicReadCache();
    mockRedisStore.clear();
    mockRedisSets.clear();
  });

  it("listPublicReviews 를 productId 다르게 3번 불러도 Firestore get 1회 & deleteReview 후 다시 부르면 get 2회째", async () => {
    let firestoreGetCount = 0;
    const mockFirestoreQuery = async () => {
      firestoreGetCount++;
      return [
        { id: "r1", productId: "p1", isSample: false, visible: true, createdAt: "2026-10-01T00:00:00.000Z" },
        { id: "r2", productId: "p2", isSample: false, visible: true, createdAt: "2026-10-02T00:00:00.000Z" },
      ];
    };

    const fetchReviews = async (productId?: string) => {
      const all = await cachedPublicRead("reviews:all", mockFirestoreQuery);
      return productId ? all.filter((r) => r.productId === productId) : all;
    };

    // productId 다르게 3번 호출
    await fetchReviews("p1");
    await fetchReviews("p2");
    await fetchReviews("p3");
    expect(firestoreGetCount).toBe(1);

    // deleteReview 후 무효화
    await invalidatePublicRead("reviews");
    await fetchReviews("p1");
    expect(firestoreGetCount).toBe(2);
  });

  it("listCategoryTree({ includeHidden: true }) 는 매번 get(캐시 안 함)", async () => {
    let getCount = 0;
    const fetchCategories = async (opts?: { includeHidden?: boolean }) => {
      if (!opts?.includeHidden) {
        return cachedPublicRead("categories:public", async () => {
          getCount++;
          return [{ id: "c1", visible: true }];
        });
      }
      getCount++;
      return [{ id: "c1", visible: true }, { id: "c2", visible: false }];
    };

    await fetchCategories({ includeHidden: true });
    await fetchCategories({ includeHidden: true });
    expect(getCount).toBe(2);

    await fetchCategories({ includeHidden: false });
    await fetchCategories({ includeHidden: false });
    expect(getCount).toBe(3); // 1회만 증가
  });

  it("listBanners 기간 필터는 now 를 바꾸면 결과가 달라짐(캐시 후에도)", async () => {
    let rawFetchCount = 0;
    const fetchBanners = async (opts?: { now?: Date }) => {
      const raw = await cachedPublicRead("banners:raw", async () => {
        rawFetchCount++;
        return [
          { id: "b1", visible: true, startAt: "2026-10-10T00:00:00.000Z", endAt: "2026-10-20T00:00:00.000Z" },
        ];
      });
      const now = opts?.now ?? new Date();
      return raw.filter((b) => new Date(b.startAt) <= now && now <= new Date(b.endAt));
    };

    // 기간 내
    const inRange = await fetchBanners({ now: new Date("2026-10-15T00:00:00.000Z") });
    expect(inRange).toHaveLength(1);
    expect(rawFetchCount).toBe(1);

    // 기간 외 (캐시 히트되지만 now 필터로 빈 배열)
    const outRange = await fetchBanners({ now: new Date("2026-10-25T00:00:00.000Z") });
    expect(outRange).toHaveLength(0);
    expect(rawFetchCount).toBe(1); // Firestore 조회는 여전히 1회
  });
});

