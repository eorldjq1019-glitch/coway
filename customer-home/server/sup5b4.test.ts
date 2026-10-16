import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { withLoadLock, _resetLoadLockForTests } from "./db/loadLock.js";
import { cachedPublicRead, _resetMemoryPublicReadCache } from "./db/publicReadCache.js";
import { snapshotAgeOk, _resetSnapshotPushMemoForTests } from "./db/supabaseSnapshots.js";
import { getHiddenReviewIds, hideReviewEverywhere, _resetHiddenReviewsForTests } from "./db/hiddenReviews.js";
import { ENV } from "./_core/env.js";

const redisStore = new Map<string, any>();
let redisThrowGet = false, redisThrowSmembers = false;
let pushedSnapshots: any[] = [];

vi.mock("@upstash/redis", () => ({
  Redis: class {
    async get(k: string) { if (redisThrowGet) throw new Error("REDIS_GET_FAIL"); return redisStore.get(k) ?? null; }
    async set(k: string, v: any, o?: any) { if (o?.nx && redisStore.has(k)) return null; redisStore.set(k, v); return "OK"; }
    async del(k: string) { redisStore.delete(k); return 1; }
    async sadd(k: string, m: string) { const s = redisStore.get(k) ?? new Set(); s.add(m); redisStore.set(k, s); return 1; }
    async smembers(k: string) {
      if (redisThrowSmembers) throw new Error("REDIS_SMEMBERS_FAIL");
      const s = redisStore.get(k);
      return s instanceof Set ? Array.from(s) : Array.isArray(s) ? s : [];
    }
  },
}));

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => true,
  getSupabaseClient: () => ({
    from: () => ({
      upsert: vi.fn().mockImplementation((row: any) => {
        pushedSnapshots.push(row);
        return Promise.resolve({ error: null });
      }),
    }),
  }),
}));

describe("SUP5B4: loadLock deadline, direct loader on no fallback, snapshotAgeOk, hidden reviews failure cache & redis push", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    redisStore.clear();
    pushedSnapshots = [];
    redisThrowGet = redisThrowSmembers = false;
    _resetLoadLockForTests();
    _resetMemoryPublicReadCache();
    _resetHiddenReviewsForTests();
    _resetSnapshotPushMemoForTests();
    ENV.supabaseUrl = "https://mock.supabase.co";
    ENV.supabaseServiceRoleKey = "mock-key";
    ENV.upstashRedisRestUrl = "https://mock.upstash.io";
    ENV.upstashRedisRestToken = "mock-token";
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.useRealTimers();
  });

  it("1. 폴링: GET 이 매번 1초 걸려도 3초 근처에서 종료 (가짜 타이머)", async () => {
    vi.useFakeTimers();
    redisStore.set("pub:v1:loadlock:poll-key", "foreign-token");
    let getCalls = 0;
    const redisProto = (await import("@upstash/redis")).Redis.prototype;
    const origGet = redisProto.get;
    redisProto.get = async function (this: any, k: string) {
      if (k === "pub:v1:poll-key") {
        getCalls++;
        await new Promise((r) => setTimeout(r, 1000));
        return null;
      }
      return origGet.call(this, k);
    };

    try {
      const fallback = vi.fn(async () => "fb-data");
      const promise = withLoadLock("poll-key", async () => "loader", fallback, { maxWaitMs: 3000, pollIntervalMs: 300 });
      for (let i = 0; i < 10; i++) {
        await vi.advanceTimersByTimeAsync(500);
        await Promise.resolve();
      }
      const res = await promise;
      expect(res).toBe("fb-data");
      expect(fallback).toHaveBeenCalledTimes(1);
      expect(getCalls).toBeLessThanOrEqual(4);
    } finally {
      redisProto.get = origGet;
      vi.useRealTimers();
    }
  });

  it("2. GET 오류 → 즉시 대기 종료 및 대체값 반환", async () => {
    redisStore.set("pub:v1:loadlock:err-key", "foreign-token");
    redisThrowGet = true;
    const fallback = vi.fn(async () => "fb-fast");
    const loader = vi.fn(async () => "loader-val");
    const start = Date.now();
    const res = await withLoadLock("err-key", loader, fallback, { maxWaitMs: 3000, pollIntervalMs: 300 });
    expect(res).toBe("fb-fast");
    expect(loader).not.toHaveBeenCalled();
    expect(fallback).toHaveBeenCalledTimes(1);
    expect(Date.now() - start).toBeLessThan(500);
  });

  it("3. 대체값 없음 → loader 1회 실행 (가용성 우선)", async () => {
    redisStore.set("pub:v1:loadlock:nofb-key", "foreign-token");
    let loaderCalls = 0;
    const loader = vi.fn(async () => { loaderCalls++; return "fresh-direct"; });
    const fallback = vi.fn(async () => null);
    const res = await withLoadLock("nofb-key", loader, fallback, { maxWaitMs: 50, pollIntervalMs: 10 });
    expect(res).toBe("fresh-direct");
    expect(loaderCalls).toBe(1);
    expect(fallback).toHaveBeenCalledTimes(1);
  });

  it("4. 보관본 응답 뒤 memoryCache 에 그 키 없음", async () => {
    redisStore.set("pub:v1:stale:stale-only-key", JSON.stringify({ v: "stale-val" }));
    const failingLoader = vi.fn(async () => { throw new Error("FIRESTORE_FAIL"); });
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => [] } as any);

    const res = await cachedPublicRead("stale-only-key", failingLoader);
    expect(res).toEqual({ v: "stale-val" });

    redisStore.delete("pub:v1:stale:stale-only-key");
    await expect(cachedPublicRead("stale-only-key", failingLoader)).rejects.toThrow("FIRESTORE_FAIL");
  });

  it("5. snapshotAgeOk: product:x 3일 false, banners:raw 3일 true, 미래 10분 false, updated_at 없음 false", () => {
    const now = Date.now();
    const threeDaysAgo = new Date(now - 3 * 24 * 60 * 60 * 1000).toISOString();
    const tenMinFuture = new Date(now + 10 * 60 * 1000).toISOString();
    expect(snapshotAgeOk("product:icon", threeDaysAgo)).toBe(false);
    expect(snapshotAgeOk("catalog", threeDaysAgo)).toBe(false);
    expect(snapshotAgeOk("banners:raw", threeDaysAgo)).toBe(true);
    expect(snapshotAgeOk("banners:raw", tenMinFuture)).toBe(false);
    expect(snapshotAgeOk("banners:raw", undefined)).toBe(false);
    expect(snapshotAgeOk("banners:raw", null)).toBe(false);
    expect(snapshotAgeOk("banners:raw", "invalid-date")).toBe(false);
  });

  it("6. 숨긴 목록: Supabase 실패 뒤 10초 내 재요청 fetch 추가 0회, 31일 사본 사용, hide 의 push 본문이 Redis 집합", async () => {
    _resetHiddenReviewsForTests();
    redisThrowSmembers = true;
    let fetchCalls = 0;
    globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes("reviews%3Ahidden")) {
        fetchCalls++;
        throw new Error("SUPABASE_DOWN");
      }
      return { ok: false };
    });

    const res1 = await getHiddenReviewIds();
    expect(res1.size).toBe(0);
    expect(fetchCalls).toBe(1);

    const res2 = await getHiddenReviewIds();
    expect(res2.size).toBe(0);
    expect(fetchCalls).toBe(1);

    _resetHiddenReviewsForTests();
    const thirtyOneDaysAgo = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString();
    globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes("reviews%3Ahidden")) {
        return { ok: true, json: async () => [{ payload: ["rev-old-31d"], updated_at: thirtyOneDaysAgo }] };
      }
      return { ok: false };
    });
    const hidden31 = await getHiddenReviewIds();
    expect(hidden31.has("rev-old-31d")).toBe(true);

    _resetHiddenReviewsForTests();
    _resetSnapshotPushMemoForTests();
    pushedSnapshots = [];
    redisThrowSmembers = false;
    redisStore.set("pub:v1:hidden:reviews", new Set(["rev-existing"]));

    await hideReviewEverywhere("rev-new");
    const lastPush = pushedSnapshots[pushedSnapshots.length - 1];
    expect(lastPush).toBeDefined();
    expect(lastPush.payload).toContain("rev-existing");
    expect(lastPush.payload).toContain("rev-new");
  });
});
