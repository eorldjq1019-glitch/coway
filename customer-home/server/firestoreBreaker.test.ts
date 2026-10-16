import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  tripFirestoreBreaker,
  isFirestoreBreakerOpen,
  tryAcquireBreakerProbe,
  closeFirestoreBreaker,
  _resetFirestoreBreakerForTests,
} from "./db/firestoreBreaker.js";
import { cachedPublicRead, _resetMemoryPublicReadCache } from "./db/publicReadCache.js";
import {
  getCachedCatalogProducts,
  setMemoryStaleCatalog,
  _resetMemoryCatalogCacheForTests,
} from "./db/catalogCache.js";
import { ENV } from "./_core/env.js";

const mockRedisStore = new Map<string, { value: any; ex?: number; expireAt?: number }>();
let redisErrorMode = false;

vi.mock("@upstash/redis", () => {
  return {
    Redis: class {
      constructor() {}
      async get(key: string) {
        if (redisErrorMode) throw new Error("Redis down");
        const entry = mockRedisStore.get(key);
        if (!entry) return null;
        if (entry.expireAt && entry.expireAt < Date.now()) {
          mockRedisStore.delete(key);
          return null;
        }
        return entry.value;
      }
      async set(key: string, value: any, opts?: { ex?: number; nx?: boolean }) {
        if (redisErrorMode) throw new Error("Redis down");
        const now = Date.now();
        const existing = mockRedisStore.get(key);
        const isExpired = existing && existing.expireAt && existing.expireAt < now;
        if (opts?.nx && existing && !isExpired) {
          return null;
        }
        const expireAt = opts?.ex ? now + opts.ex * 1000 : undefined;
        mockRedisStore.set(key, { value, ex: opts?.ex, expireAt });
        return "OK";
      }
      async del(key: string) {
        if (redisErrorMode) throw new Error("Redis down");
        mockRedisStore.delete(key);
      }
    },
  };
});

describe("firestoreBreaker", () => {
  beforeEach(() => {
    _resetFirestoreBreakerForTests();
    _resetMemoryPublicReadCache();
    mockRedisStore.clear();
    redisErrorMode = false;
    (ENV as any).upstashRedisRestUrl = "https://mock-redis.upstash.io";
    (ENV as any).upstashRedisRestToken = "mock-token";
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("1. breaker trip -> isFirestoreBreakerOpen returns true", async () => {
    expect(await isFirestoreBreakerOpen()).toBe(false);
    await tripFirestoreBreaker();
    expect(await isFirestoreBreakerOpen()).toBe(true);
  });

  it("2. breaker expires after 10 minutes", async () => {
    vi.useFakeTimers();
    await tripFirestoreBreaker();
    expect(await isFirestoreBreakerOpen()).toBe(true);

    // Advance 9 minutes -> still open
    await vi.advanceTimersByTimeAsync(9 * 60 * 1000);
    expect(await isFirestoreBreakerOpen()).toBe(true);

    // Advance past 10 minutes -> closed
    await vi.advanceTimersByTimeAsync(2 * 60 * 1000);
    expect(await isFirestoreBreakerOpen()).toBe(false);
  });

  it("3. tryAcquireBreakerProbe: only one probe granted per 60s", async () => {
    await tripFirestoreBreaker();
    const probe1 = await tryAcquireBreakerProbe();
    expect(probe1).toBe(true);

    const probe2 = await tryAcquireBreakerProbe();
    expect(probe2).toBe(false);
  });

  it("4. closeFirestoreBreaker resets breaker and probe", async () => {
    await tripFirestoreBreaker();
    expect(await isFirestoreBreakerOpen()).toBe(true);

    await closeFirestoreBreaker();
    expect(await isFirestoreBreakerOpen()).toBe(false);

    const probe = await tryAcquireBreakerProbe();
    expect(probe).toBe(true);
  });

  it("5. Redis down fallback to memory breaker", async () => {
    redisErrorMode = true;
    expect(await isFirestoreBreakerOpen()).toBe(false);
    await tripFirestoreBreaker();
    expect(await isFirestoreBreakerOpen()).toBe(true);

    const probe1 = await tryAcquireBreakerProbe();
    expect(probe1).toBe(true);
    const probe2 = await tryAcquireBreakerProbe();
    expect(probe2).toBe(false);

    await closeFirestoreBreaker();
    expect(await isFirestoreBreakerOpen()).toBe(false);
  });

  it("6. cachedPublicRead: breaker open bypasses loader unless probe granted, returns stale if available", async () => {
    const loader = vi.fn().mockResolvedValue({ status: "active" });
    const first = await cachedPublicRead("faq:sample", loader);
    expect(first).toEqual({ status: "active" });
    expect(loader).toHaveBeenCalledTimes(1);

    await tripFirestoreBreaker();
    // Consume probe
    await tryAcquireBreakerProbe();

    // Now loader is NOT called, fallback or stale is returned
    loader.mockClear();
    const second = await cachedPublicRead("faq:sample", loader);
    expect(second).toEqual({ status: "active" });
    expect(loader).toHaveBeenCalledTimes(0);
  });

  it("7. cachedPublicRead: breaker open with no probe and no stale throws FIRESTORE_BREAKER_OPEN", async () => {
    await tripFirestoreBreaker();
    await tryAcquireBreakerProbe();
    const loader = vi.fn().mockResolvedValue({ status: "new" });
    await expect(cachedPublicRead("product:unknown", loader)).rejects.toThrow("FIRESTORE_BREAKER_OPEN");
    expect(loader).not.toHaveBeenCalled();
  });

  it("8. cachedPublicRead: probe granted + loader success closes breaker", async () => {
    await tripFirestoreBreaker();
    expect(await isFirestoreBreakerOpen()).toBe(true);
    const loader = vi.fn().mockResolvedValue({ status: "fresh" });
    const res = await cachedPublicRead("faq:probe", loader);
    expect(res).toEqual({ status: "fresh" });
    expect(await isFirestoreBreakerOpen()).toBe(false);
  });

  it("9. cachedPublicRead: loader code 8 trips breaker", async () => {
    expect(await isFirestoreBreakerOpen()).toBe(false);
    const quotaErr: any = new Error("Resource exhausted");
    quotaErr.code = 8;
    const loader = vi.fn().mockRejectedValue(quotaErr);
    await expect(cachedPublicRead("faq:fail", loader)).rejects.toThrow("Resource exhausted");
    expect(await isFirestoreBreakerOpen()).toBe(true);
  });

  it("10. getCachedCatalogProducts: breaker open logic", async () => {
    _resetMemoryCatalogCacheForTests();
    await tripFirestoreBreaker();
    const hitProbe = await getCachedCatalogProducts();
    expect(hitProbe).toBeNull();

    setMemoryStaleCatalog([{ id: "p1", name: "정수기" } as any]);
    const hitStale = await getCachedCatalogProducts();
    expect(hitStale).toHaveLength(1);
  });
});
