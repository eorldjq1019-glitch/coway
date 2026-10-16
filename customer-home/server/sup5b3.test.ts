import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import express from "express";
import http from "http";
import type { AddressInfo } from "net";
import { withLoadLock, _resetLoadLockForTests } from "./db/loadLock.js";
import { cachedPublicRead, _resetMemoryPublicReadCache } from "./db/publicReadCache.js";
import { getHiddenReviewIds, _resetHiddenReviewsForTests } from "./db/hiddenReviews.js";
import { registerCronPublicRoutes } from "./_core/cronPublicRoutes.js";
import * as pubRef from "./db/publicRefresh.js";
import { ENV } from "./_core/env.js";

const redisStore = new Map<string, any>();
let redisThrowSmembers = false;

vi.mock("@upstash/redis", () => ({
  Redis: class {
    async get(k: string) { return redisStore.get(k) ?? null; }
    async set(k: string, v: any, o?: any) {
      if (o?.nx && redisStore.has(k)) return null;
      redisStore.set(k, v);
      return "OK";
    }
    async del(k: string) { redisStore.delete(k); return 1; }
    async sadd(k: string, m: string) {
      const s = redisStore.get(k) ?? new Set();
      s.add(m);
      redisStore.set(k, s);
      return 1;
    }
    async smembers(k: string) {
      if (redisThrowSmembers) throw new Error("REDIS_SMEMBERS_FAIL");
      const s = redisStore.get(k);
      return s instanceof Set ? Array.from(s) : Array.isArray(s) ? s : [];
    }
  },
}));

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => true,
  getSupabaseClient: () => ({}),
}));

describe("SUP5B3: dogpiling lock, single Supabase check, cron error status, and hidden review order", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    redisStore.clear();
    redisThrowSmembers = false;
    _resetLoadLockForTests();
    _resetMemoryPublicReadCache();
    _resetHiddenReviewsForTests();
    ENV.cronSecret = "test-secret-32-chars-long-token";
    ENV.supabaseUrl = "https://mock.supabase.co";
    ENV.supabaseServiceRoleKey = "mock-key";
    ENV.upstashRedisRestUrl = "https://mock.upstash.io";
    ENV.upstashRedisRestToken = "mock-token";
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("1. 서버 3개 흉내: withLoadLock 동시 3회 → loader 1회, 나머지는 Redis에 채워진 값", async () => {
    let loaderCalls = 0;
    const loader = async () => {
      loaderCalls++;
      await new Promise((r) => setTimeout(r, 30));
      return "fresh-data";
    };
    const results = await Promise.all([
      withLoadLock("test-key-1", loader, async () => "fb", { pollIntervalMs: 20, maxWaitMs: 800 }),
      withLoadLock("test-key-1", loader, async () => "fb", { pollIntervalMs: 20, maxWaitMs: 800 }),
      withLoadLock("test-key-1", loader, async () => "fb", { pollIntervalMs: 20, maxWaitMs: 800 }),
    ]);
    expect(loaderCalls).toBe(1);
    expect(results).toEqual(["fresh-data", "fresh-data", "fresh-data"]);
  });

  it("2. 잠금 보유 서버가 3초 안에 못 채우면 나머지는 보관본", async () => {
    redisStore.set("pub:v1:loadlock:test-key-2", "foreign-server-token");
    const loader2 = vi.fn(async () => "fresh-2");
    const fallback2 = vi.fn(async () => "stale-fallback-2");
    const res = await withLoadLock("test-key-2", loader2, fallback2, { pollIntervalMs: 20, maxWaitMs: 80 });
    expect(loader2).not.toHaveBeenCalled();
    expect(fallback2).toHaveBeenCalledTimes(1);
    expect(res).toBe("stale-fallback-2");
  });

  it("3. Redis 없음 → loader 각자", async () => {
    ENV.upstashRedisRestUrl = "";
    _resetLoadLockForTests();
    let loaderCalls = 0;
    const loader = async () => { loaderCalls++; return "each-data"; };
    const results = await Promise.all([
      withLoadLock("test-key-3", loader, async () => "fb"),
      withLoadLock("test-key-3", loader, async () => "fb"),
      withLoadLock("test-key-3", loader, async () => "fb"),
    ]);
    expect(loaderCalls).toBe(3);
    expect(results).toEqual(["each-data", "each-data", "each-data"]);
  });

  it("4. Supabase 3초 시간 초과 한 번 → 대체 경로에서 Supabase fetch 추가 0회", async () => {
    let snapFetchCount = 0;
    globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes("public_snapshots")) {
        snapFetchCount++;
        const err: any = new Error("AbortError");
        err.name = "AbortError";
        throw err;
      }
      return { ok: true, json: async () => [] };
    });
    const failingLoader = vi.fn(async () => { throw new Error("FIRESTORE_DEAD"); });
    await expect(cachedPublicRead("broken-key", failingLoader)).rejects.toThrow("FIRESTORE_DEAD");
    expect(snapFetchCount).toBe(1);
  });

  it("5. 크론: 키 하나 실패 → 500, breaker 만 → 200·degraded", async () => {
    const app = express();
    registerCronPublicRoutes(app);
    const server = http.createServer(app);
    await new Promise<void>((r) => server.listen(0, r));
    const port = (server.address() as AddressInfo).port;
    try {
      const spy = vi.spyOn(pubRef, "refreshAllPublic");
      spy.mockResolvedValueOnce({
        keys: { "categories:public": { ok: false, reason: "timeout" }, "banners:raw": { ok: true } },
        catalog: true,
      });
      const resFail = await fetch(`http://127.0.0.1:${port}/api/cron/refresh-public`, {
        method: "POST",
        headers: { Authorization: `Bearer ${ENV.cronSecret}` },
      });
      expect(resFail.status).toBe(500);
      const dataFail = (await resFail.json()) as any;
      expect(dataFail.ok).toBe(false);

      spy.mockResolvedValueOnce({
        keys: { "categories:public": { ok: false, reason: "breaker" }, "banners:raw": { ok: false, reason: "breaker" } },
        catalog: true,
      });
      const resBreaker = await fetch(`http://127.0.0.1:${port}/api/cron/refresh-public`, {
        method: "POST",
        headers: { Authorization: `Bearer ${ENV.cronSecret}` },
      });
      expect(resBreaker.status).toBe(200);
      const dataBreaker = (await resBreaker.json()) as any;
      expect(dataBreaker.ok).toBe(false);
      expect(dataBreaker.degraded).toBe(true);
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
    }
  });

  it("6. 숨긴 목록: Redis 오류 + Supabase 사본 ['r2'] + 메모리 빈 집합 → r2 숨김", async () => {
    redisThrowSmembers = true;
    _resetHiddenReviewsForTests();
    globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes("reviews%3Ahidden")) {
        return { ok: true, json: async () => [{ payload: ["r2"], updated_at: new Date().toISOString() }] };
      }
      return { ok: false };
    });
    const hidden = await getHiddenReviewIds();
    expect(hidden.has("r2")).toBe(true);
  });
});
