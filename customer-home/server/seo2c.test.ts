import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { pingIndexNow, _resetIndexNowForTests, SITE } from "./seo/indexNow.js";
import { refreshAllPublic } from "./db/publicRefresh.js";
import { refreshAfterCatalogMutation } from "./db/catalogRefresh.js";
import { ENV } from "./_core/env.js";

const redisStore = new Map<string, any>();
const redisSetCalls: Array<{ key: string; value: any; opts?: any }> = [];
let fetchCalls = 0, fetchStatus = 200, fetchHeaders: Headers = new Headers(), payloads: any[] = [];
let redisThrowRetryAfter = false, advanceTimeOnHset = false, deadlineAtForTest = 0;
const mockPrimePublicRead = vi.fn(async () => {}), mockGetActiveLoader = vi.fn();
const mockSetCachedCatalogProducts = vi.fn(async () => {});
const mockLoadCatalog = vi.fn(async () => [{ id: "p1", name: "정수기", visible: true, version: 1 }]);
let mockCatalog: any[] | null = null, mockCategories: any[] | null = null;

vi.mock("@upstash/redis", () => ({
  Redis: class {
    async get(k: string) {
      if (k === "seo:indexnow:retry_after" && redisThrowRetryAfter) throw new Error("REDIS_GET_ERROR");
      return redisStore.get(k) ?? null;
    }
    async set(k: string, v: any, opts?: any) {
      redisStore.set(k, v);
      redisSetCalls.push({ key: k, value: v, opts });
      return "OK";
    }
    async incr(k: string) {
      const next = (Number(redisStore.get(k)) || 0) + 1;
      redisStore.set(k, next);
      return next;
    }
    async expire() { return 1; }
    async hgetall(k: string) { const h = redisStore.get(k); return h ? { ...h } : null; }
    async hset(k: string, obj: any) {
      const h = redisStore.get(k) || {};
      Object.assign(h, obj);
      redisStore.set(k, h);
      if (advanceTimeOnHset) vi.setSystemTime(new Date(deadlineAtForTest + 5000));
      return Object.keys(obj).length;
    }
    async hdel(k: string, ...fields: string[]) {
      const h = redisStore.get(k);
      if (h) fields.forEach((f) => delete h[f]);
      return fields.length;
    }
  },
}));

vi.mock("./db/publicReadPrime.js", async (importOriginal) => {
  const actual = (await importOriginal()) as any;
  return { ...actual, primePublicRead: (...args: any[]) => mockPrimePublicRead(...args), getActiveLoader: (k: string) => mockGetActiveLoader(k) };
});
vi.mock("./db/catalog.js", () => ({ loadCatalogFromFirestore: () => mockLoadCatalog() }));
vi.mock("./db/catalogCache.js", () => ({
  setCachedCatalogProducts: (...args: any[]) => mockSetCachedCatalogProducts(...args),
  getCachedCatalogProducts: vi.fn(async () => mockCatalog),
}));
vi.mock("./db/storeCategories.js", () => ({ getCachedCategoryTree: vi.fn(async () => mockCategories) }));
vi.mock("./db/hiddenReviews.js", () => ({ pushHiddenReviewsSnapshot: vi.fn(async () => true) }));

describe("SEO2C: 25초 마감 뒤 늦은 덮어쓰기 차단·429 잠금 fail-closed·시험 분기 제거", () => {
  const originalFetch = globalThis.fetch, originalVercelEnv = process.env.VERCEL_ENV;

  beforeEach(() => {
    vi.clearAllMocks();
    redisStore.clear();
    redisSetCalls.length = 0; fetchCalls = 0; fetchStatus = 200; fetchHeaders = new Headers();
    payloads = []; redisThrowRetryAfter = false; advanceTimeOnHset = false; deadlineAtForTest = 0;
    _resetIndexNowForTests();
    process.env.VERCEL_ENV = "production";
    ENV.upstashRedisRestUrl = "https://mock.upstash.io"; ENV.upstashRedisRestToken = "mock-token";
    mockCatalog = [{ id: "p1", name: "정수기", visible: true, updatedAt: "2026-10-16T00:00:00.000Z" }];
    mockCategories = [{ id: "c1", slug: "water", name: "정수기", visible: true, children: [] }];

    globalThis.fetch = vi.fn().mockImplementation(async (url: string, init?: any) => {
      if (String(url).includes("api.indexnow.org")) {
        fetchCalls++;
        if (init?.body) payloads.push(JSON.parse(init.body));
        return {
          ok: fetchStatus === 200 || fetchStatus === 202, status: fetchStatus,
          headers: fetchHeaders, json: async () => ({}), text: async () => "",
        };
      }
      return { ok: true, json: async () => [] };
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch; process.env.VERCEL_ENV = originalVercelEnv; vi.useRealTimers();
  });

  it("1. 키 로더가 30초 걸림 → refreshAllPublic 약 25초에 반환, 그 뒤 로더가 끝나도 primePublicRead 호출 0", async () => {
    vi.useFakeTimers();
    mockGetActiveLoader.mockImplementation((k: string) => {
      if (k === "categories:public") return () => new Promise((resolve) => setTimeout(() => resolve(["cat-data"]), 30_000));
      return () => Promise.resolve(["quick-data"]);
    });

    const promise = refreshAllPublic();
    await vi.advanceTimersByTimeAsync(25_000);
    const res = await promise;
    expect(res.keys["categories:public"].reason).toBe("deadline");
    expect(mockPrimePublicRead).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(10_000);
    expect(mockPrimePublicRead).not.toHaveBeenCalled();
  });

  it("2. 카탈로그 로더가 마감 뒤 끝남 → setCachedCatalogProducts 호출 0", async () => {
    vi.useFakeTimers();
    const now = Date.now(), deadlineAt = now + 1_000;
    mockLoadCatalog.mockImplementation(() => new Promise((resolve) => {
      setTimeout(() => resolve([{ id: "p1", name: "정수기", visible: true, version: 1 }]), 2_000);
    }));

    const promise = refreshAfterCatalogMutation({ deadlineAt });
    await vi.advanceTimersByTimeAsync(2_500);
    const res = await promise;
    expect(res.ok).toBe(false);
    expect(mockSetCachedCatalogProducts).not.toHaveBeenCalled();
  });

  it("3. opts 없이 refreshAfterCatalogMutation → 기존처럼 setCachedCatalogProducts 1회", async () => {
    mockLoadCatalog.mockResolvedValue([{ id: "p1", name: "정수기", visible: true, version: 1 }]);
    const res = await refreshAfterCatalogMutation();
    expect(res.ok).toBe(true);
    expect(mockSetCachedCatalogProducts).toHaveBeenCalledTimes(1);
  });

  it("4. IndexNow 첫 묶음 성공 뒤 마감 → 둘째 묶음 fetch 0·둘째 묶음 sig 저장 0", async () => {
    vi.useFakeTimers();
    mockCategories = [];
    mockCatalog = Array.from({ length: 10_001 }, (_, i) => ({ id: `p${i}`, visible: true, updatedAt: "2026-10-16T00:00:00.000Z" }));
    const now = new Date();
    deadlineAtForTest = now.getTime() + 10_000;
    advanceTimeOnHset = true;

    const res = await pingIndexNow({ manual: false, now, deadlineAt: deadlineAtForTest });
    expect(res.ok).toBe(false);
    expect(res.skipped).toBe("deadline");
    expect(fetchCalls).toBe(1);
    expect(payloads).toHaveLength(1);
    expect(payloads[0].urlList).toHaveLength(10_000);
    expect(res.sent).toBe(10_000);

    const sigs = redisStore.get("seo:indexnow:sig") || {};
    expect(Object.keys(sigs)).toHaveLength(10_000);
    expect(sigs[`${SITE}/product/p10000`]).toBeUndefined();
  });

  it("5. retry_after 읽기 Redis 오류 → limit_unavailable·fetch 0", async () => {
    redisThrowRetryAfter = true;
    const res = await pingIndexNow({ manual: false });
    expect(res.ok).toBe(false);
    expect(res.skipped).toBe("limit_unavailable");
    expect(fetchCalls).toBe(0);
  });

  it("6. 429 + Retry-After: 120 (실제 Headers) → 잠금 저장 ex 120", async () => {
    fetchStatus = 429;
    fetchHeaders = new Headers({ "retry-after": "120" });
    const res = await pingIndexNow({ manual: false });
    expect(res.ok).toBe(false);
    expect(res.status).toBe(429);
    const lockCall = redisSetCalls.find((c) => c.key === "seo:indexnow:retry_after");
    expect(lockCall).toBeDefined();
    expect(lockCall?.value).toBe("locked");
    expect(lockCall?.opts).toEqual({ ex: 120 });
  });
});
