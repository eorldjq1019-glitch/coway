import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cachedPublicRead, _resetMemoryPublicReadCache } from "./db/publicReadCache.js";
import { resolvePublicReadFallback } from "./db/publicReadFallback.js";
import { deleteSnapshot } from "./db/supabaseSnapshots.js";
import { ENV } from "./_core/env.js";

const redisStore = new Map<string, any>();
vi.mock("@upstash/redis", () => ({
  Redis: class {
    async get(key: string) { return redisStore.get(key) ?? null; }
    async set(key: string, value: any) { redisStore.set(key, value); return "OK"; }
    async del(key: string) { redisStore.delete(key); return 1; }
    async sadd() { return 1; }
    async smembers() { return []; }
  },
}));

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => true,
  getSupabaseClient: () => ({
    from: () => ({ upsert: vi.fn().mockResolvedValue({ error: null }) }),
  }),
}));

describe("SUP5B read order & fallback", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    _resetMemoryPublicReadCache();
    redisStore.clear();
    ENV.supabaseUrl = "https://mock.supabase.co";
    ENV.supabaseServiceRoleKey = "mock-key";
    ENV.upstashRedisRestUrl = "https://mock.upstash.io";
    ENV.upstashRedisRestToken = "mock-token";
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.useRealTimers();
  });

  it("1. Supabase 사본 1시간 전 → loader 0회 및 사본 반환", async () => {
    const oneHourAgo = new Date(Date.now() - 3600 * 1000).toISOString();
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ payload: { msg: "from-supabase" }, updated_at: oneHourAgo }],
    } as any);

    let loaderCalled = false;
    const res = await cachedPublicRead("categories:public", async () => {
      loaderCalled = true;
      return { msg: "from-loader" };
    });

    expect(loaderCalled).toBe(false);
    expect(res).toEqual({ msg: "from-supabase" });
  });

  it("2. Supabase 사본 13시간 전 → loader 1회 호출", async () => {
    const thirteenHoursAgo = new Date(Date.now() - 13 * 3600 * 1000).toISOString();
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ payload: { msg: "old" }, updated_at: thirteenHoursAgo }],
    } as any);

    let loaderCount = 0;
    const res = await cachedPublicRead("categories:public", async () => {
      loaderCount++;
      return { msg: "fresh-from-loader" };
    });

    expect(loaderCount).toBe(1);
    expect(res).toEqual({ msg: "fresh-from-loader" });
  });

  it("3. updated_at 없음 → fail-closed 로 loader 1회 호출", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ payload: { msg: "no-time" } }],
    } as any);

    let loaderCount = 0;
    const res = await cachedPublicRead("categories:public", async () => {
      loaderCount++;
      return { msg: "fresh" };
    });

    expect(loaderCount).toBe(1);
    expect(res).toEqual({ msg: "fresh" });
  });

  it("4. Supabase 무응답(지연) → 3초 타임아웃 후 loader 1회 호출", async () => {
    vi.useFakeTimers();
    globalThis.fetch = vi.fn().mockImplementation(() => new Promise(() => {}));

    let loaderCount = 0;
    const readPromise = cachedPublicRead("banners:raw", async () => {
      loaderCount++;
      return [{ id: "b1" }];
    });

    await vi.advanceTimersByTimeAsync(3500);
    const res = await readPromise;

    expect(loaderCount).toBe(1);
    expect(res).toEqual([{ id: "b1" }]);
  });

  it("5. memoryStale 11분 지난 값은 fallback 에서 안 씀", async () => {
    const memoryStale = new Map<string, any>();
    memoryStale.set("test:key", {
      data: { v: "stale-val" },
      timestamp: Date.now() - 11 * 60 * 1000,
    });

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [],
    } as any);

    const fallback = await resolvePublicReadFallback("test:key", memoryStale);
    expect(fallback).toBeNull();
  });

  it("6. deleteSnapshot: 500 응답 → false 반환", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 500 } as any);
    const ok = await deleteSnapshot("some:key");
    expect(ok).toBe(false);
  });
});
