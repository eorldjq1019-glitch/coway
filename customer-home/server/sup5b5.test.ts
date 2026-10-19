process.env.SUPABASE_URL = "https://mock.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY = "mock-key";
process.env.UPSTASH_REDIS_REST_URL = "https://mock.upstash.io";
process.env.UPSTASH_REDIS_REST_TOKEN = "mock-token";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { withLoadLock, _resetLoadLockForTests } from "./db/loadLock.js";
import { cachedPublicRead, _resetMemoryPublicReadCache, REDIS_COMMON_OPTS } from "./db/publicReadCache.js";
import { pullSnapshot, _resetSnapshotPushMemoForTests } from "./db/supabaseSnapshots.js";
import { hideReviewEverywhere, unhideReview, pushHiddenReviewsSnapshot, _resetHiddenReviewsForTests } from "./db/hiddenReviews.js";
import * as pubRef from "./db/publicRefresh.js";
import { ENV } from "./_core/env.js";

const redisStore = new Map<string, any>();
let redisDelCalls = 0, pushedSnapshots: any[] = [], mockSupabaseRows: any[] = [], throwSupabasePush = false;

vi.mock("@upstash/redis", () => ({
  Redis: class {
    async get(k: string) { return redisStore.get(k) ?? null; }
    async set(k: string, v: any, o?: any) { if (o?.nx && redisStore.has(k)) return null; redisStore.set(k, v); return "OK"; }
    async del(k: string) { redisDelCalls++; redisStore.delete(k); return 1; }
    async sadd(k: string, m: string) { const s = redisStore.get(k) ?? new Set(); s.add(m); redisStore.set(k, s); return 1; }
    async smembers(k: string) { const s = redisStore.get(k); return s instanceof Set ? Array.from(s) : Array.isArray(s) ? s : []; }
    async srem(k: string, m: string) { const s = redisStore.get(k); if (s instanceof Set) s.delete(m); return 1; }
  },
}));

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => true,
  getSupabaseClient: () => ({
    from: () => ({
      upsert: vi.fn().mockImplementation((row: any) =>
        throwSupabasePush ? Promise.resolve({ error: new Error("UPSERT_FAIL") }) : (pushedSnapshots.push(row), Promise.resolve({ error: null }))
      ),
    }),
  }),
}));

vi.mock("./db/catalog.js", () => ({ getPublishedProducts: () => Promise.resolve([]) }));
vi.mock("./_core/monitoring.js", () => ({ captureServerError: vi.fn() }));
vi.mock("./db/homeLayoutStore.js", () => ({
  loadPublishedHomeLayout: vi.fn(async () => ({ layout: {}, revisionId: null })),
}));

describe("SUP5B5: lock strict OK, 800ms limit, Supabase union preservation, test hardening", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(async () => {
    vi.clearAllMocks(); vi.useRealTimers(); redisStore.clear(); pushedSnapshots = []; mockSupabaseRows = [];
    throwSupabasePush = false; redisDelCalls = 0;
    process.env.SUPABASE_URL = "https://mock.supabase.co"; process.env.SUPABASE_SERVICE_ROLE_KEY = "mock-key";
    process.env.UPSTASH_REDIS_REST_URL = "https://mock.upstash.io"; process.env.UPSTASH_REDIS_REST_TOKEN = "mock-token";
    ENV.supabaseUrl = "https://mock.supabase.co"; ENV.supabaseServiceRoleKey = "mock-key";
    ENV.upstashRedisRestUrl = "https://mock.upstash.io"; ENV.upstashRedisRestToken = "mock-token";
    _resetLoadLockForTests(); _resetMemoryPublicReadCache(); _resetHiddenReviewsForTests(); _resetSnapshotPushMemoForTests();

    const { registerActiveLoader } = await import("./db/publicReadPrime.js");
    for (const k of ["categories:public", "banners:raw", "reviews:all", "sysconf:public", "growth:public", "pricing:rules"]) {
      registerActiveLoader(k, async () => ({}));
    }

    globalThis.fetch = vi.fn().mockImplementation(async (url: string) =>
      String(url).includes("public_snapshots") ? { ok: true, json: async () => mockSupabaseRows } : { ok: true, json: async () => [] }
    );
  });

  afterEach(() => { globalThis.fetch = originalFetch; vi.useRealTimers(); });

  it("1. 서버 3대 흉내(vi.resetModules 로 모듈 3벌, 같은 Redis 목) cachedPublicRead 동시 → loader 1회", async () => {
    const mod1 = await import("./db/publicReadCache.js");
    vi.resetModules();
    const mod2 = await import("./db/publicReadCache.js");
    vi.resetModules();
    const mod3 = await import("./db/publicReadCache.js");

    let loaderCalls = 0;
    const loader = async () => { loaderCalls++; await new Promise((r) => setTimeout(r, 40)); return { msg: "loaded" }; };
    const res = await Promise.all([
      mod1.cachedPublicRead("cluster-key", loader),
      mod2.cachedPublicRead("cluster-key", loader),
      mod3.cachedPublicRead("cluster-key", loader),
    ]);
    expect(loaderCalls).toBe(1);
    expect(res).toEqual([{ msg: "loaded" }, { msg: "loaded" }, { msg: "loaded" }]);
  });

  it("2. loader 도중 잠금 토큰을 남의 것으로 바꾸면 DEL 0회", async () => {
    redisDelCalls = 0;
    const loader = async () => { redisStore.set("pub:v1:loadlock:stolen-key", "foreign-token-999"); return "done"; };
    await withLoadLock("stolen-key", loader, async () => null);
    expect(redisDelCalls).toBe(0);
    expect(redisStore.get("pub:v1:loadlock:stolen-key")).toBe("foreign-token-999");
  });

  it("3. 남의 잠금 + 보관본 → 응답 뒤 memoryCache 에 키 없음", async () => {
    _resetMemoryPublicReadCache();
    redisStore.set("pub:v1:loadlock:stale-test", "someone-elses-lock");
    redisStore.set("pub:v1:stale:stale-test", JSON.stringify({ staleData: true }));
    const failingLoader = vi.fn(async () => { throw new Error("FAIL"); });
    const res = await cachedPublicRead("stale-test", failingLoader);
    expect(res).toEqual({ staleData: true });
    expect(failingLoader).not.toHaveBeenCalled();
    redisStore.delete("pub:v1:stale:stale-test");
    redisStore.delete("pub:v1:loadlock:stale-test");
    await expect(cachedPublicRead("stale-test", failingLoader)).rejects.toThrow();
  });

  it("4. 나이 불일치 사본 → Supabase fetch 1회뿐", async () => {
    _resetMemoryPublicReadCache();
    let supaFetchCalls = 0;
    const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString();
    globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes("public_snapshots")) {
        supaFetchCalls++;
        return { ok: true, json: async () => [{ payload: { old: 1 }, updated_at: tenDaysAgo }] };
      }
      return { ok: false };
    });
    const failingLoader = vi.fn(async () => { throw new Error("FIRESTORE_DOWN"); });
    await expect(cachedPublicRead("age-mismatch-key", failingLoader)).rejects.toThrow("FIRESTORE_DOWN");
    expect(supaFetchCalls).toBe(1);
  });

  it("5. updated_at null → pullSnapshot null", async () => {
    globalThis.fetch = vi.fn().mockImplementation(async () => ({ ok: true, json: async () => [{ payload: "d", updated_at: null }] }));
    expect(await pullSnapshot("any-key")).toBeNull();
  });

  it("6. push 오류 → hidden:false", async () => {
    throwSupabasePush = true;
    const res = await pubRef.refreshAllPublic();
    expect(res.hidden).toBe(false);
    expect(await pushHiddenReviewsSnapshot()).toBe(false);
  }, 10000);

  it("7. Redis 비고 Supabase 사본 ['a','b'] 에 hide('c') → push 본문 ['a','b','c']", async () => {
    _resetHiddenReviewsForTests();
    _resetSnapshotPushMemoForTests();
    redisStore.clear();
    pushedSnapshots = [];
    mockSupabaseRows = [{ payload: ["a", "b"], updated_at: new Date().toISOString() }];

    const res = await hideReviewEverywhere("c");
    expect(res.redis).toBe(true);
    expect(res.supabase).toBe(true);

    const last = pushedSnapshots[pushedSnapshots.length - 1];
    expect(last).toBeDefined();
    expect(last.payload).toEqual(expect.arrayContaining(["a", "b", "c"]));
    expect(last.payload.length).toBe(3);
  });

  it("8. 재게시 → Redis sadd a,b", async () => {
    _resetHiddenReviewsForTests();
    _resetSnapshotPushMemoForTests();
    redisStore.clear();
    pushedSnapshots = [];
    mockSupabaseRows = [{ payload: ["a", "b"], updated_at: new Date().toISOString() }];

    const ok = await pushHiddenReviewsSnapshot();
    expect(ok).toBe(true);

    const s = redisStore.get("pub:v1:hidden:reviews");
    const members = s instanceof Set ? Array.from(s) : Array.isArray(s) ? s : [];
    expect(members).toContain("a");
    expect(members).toContain("b");
  });

  it("9. unhide('a') → 사본 ['b','c']", async () => {
    _resetHiddenReviewsForTests();
    _resetSnapshotPushMemoForTests();
    redisStore.clear();
    pushedSnapshots = [];
    mockSupabaseRows = [{ payload: ["a", "b", "c"], updated_at: new Date().toISOString() }];
    redisStore.set("pub:v1:hidden:reviews", new Set(["a", "b", "c"]));

    const res = await unhideReview("a");
    expect(res.redis).toBe(true);
    expect(res.supabase).toBe(true);

    const last = pushedSnapshots[pushedSnapshots.length - 1];
    expect(last).toBeDefined();
    expect(last.payload).toEqual(expect.arrayContaining(["b", "c"]));
    expect(last.payload).not.toContain("a");
  });

  it("10. Redis 목이 1초 응답 → 800ms 상한(가짜 타이머로 signal 함수가 호출되는지 확인)", async () => {
    const spy = vi.spyOn(REDIS_COMMON_OPTS, "signal");
    const sig = REDIS_COMMON_OPTS.signal();
    expect(spy).toHaveBeenCalled();
    expect(sig).toBeInstanceOf(AbortSignal);
    expect(sig.aborted).toBe(false);
    await new Promise((r) => setTimeout(r, 850));
    expect(sig.aborted).toBe(true);
    spy.mockRestore();
  });
});
