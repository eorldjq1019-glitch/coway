import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  hideReviewEverywhere,
  unhideReview,
  getHiddenReviewIds,
  _resetHiddenReviewsForTests,
} from "./db/hiddenReviews.js";
import { listPublicReviews, deleteReview } from "./db/storeReviews.js";
import { moderateReview } from "./db/storeReviewSubmit.js";
import { _resetMemoryPublicReadCache, cachedPublicRead } from "./db/publicReadCache.js";
vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(),
  },
}));
import { firestore } from "./_core/firestore.js";
import { ENV } from "./_core/env.js";

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(),
  },
}));

const redisSet = new Set<string>();
let redisThrowError = false;

vi.mock("@upstash/redis", () => ({
  Redis: class {
    async get() { return null; }
    async set() { return "OK"; }
    async del() { return 1; }
    async sadd(_key: string, member: string) {
      if (redisThrowError) throw new Error("REDIS_DOWN");
      redisSet.add(member);
      return 1;
    }
    async srem(_key: string, member: string) {
      if (redisThrowError) throw new Error("REDIS_DOWN");
      redisSet.delete(member);
      return 1;
    }
    async smembers() {
      if (redisThrowError) throw new Error("REDIS_DOWN");
      return Array.from(redisSet);
    }
  },
}));

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => true,
  getSupabaseClient: () => ({
    from: () => ({ upsert: vi.fn().mockResolvedValue({ error: null }) }),
  }),
}));

describe("SUP5B hidden reviews list", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    _resetMemoryPublicReadCache();
    _resetHiddenReviewsForTests();
    redisSet.clear();
    redisThrowError = false;
    ENV.supabaseUrl = "https://mock.supabase.co";
    ENV.supabaseServiceRoleKey = "mock-key";
    ENV.upstashRedisRestUrl = "https://mock.upstash.io";
    ENV.upstashRedisRestToken = "mock-token";
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.useRealTimers();
  });

  it("1. 사본 [r1,r2,r3] + hideReviewEverywhere('r2') → listPublicReviews 결과 [r1,r3]", async () => {
    const reviews = [
      { id: "r1", rating: 5, body: "좋아요1", createdAt: "2026-10-16T10:00:00.000Z", isSample: false, visible: true },
      { id: "r2", rating: 5, body: "좋아요2", createdAt: "2026-10-16T10:01:00.000Z", isSample: false, visible: true },
      { id: "r3", rating: 5, body: "좋아요3", createdAt: "2026-10-16T10:02:00.000Z", isSample: false, visible: true },
    ];

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ payload: reviews, updated_at: new Date().toISOString() }],
    } as any);

    await hideReviewEverywhere("r2");
    const res = await listPublicReviews();
    expect(res.items.map((r) => r.id)).toEqual(["r3", "r1"]);
  });

  it("2. 다른 인스턴스 흉내: 메모리 캐시에 [r1,r2,r3] 살아있어도 Redis 집합에 r2 있으면 결과에서 빠짐", async () => {
    const reviews = [
      { id: "r1", rating: 5, body: "좋아요1", createdAt: "2026-10-16T10:00:00.000Z", isSample: false, visible: true },
      { id: "r2", rating: 5, body: "좋아요2", createdAt: "2026-10-16T10:01:00.000Z", isSample: false, visible: true },
      { id: "r3", rating: 5, body: "좋아요3", createdAt: "2026-10-16T10:02:00.000Z", isSample: false, visible: true },
    ];
    await cachedPublicRead("reviews:all", async () => reviews);

    redisSet.add("r2");

    const res = await listPublicReviews();
    expect(res.items.map((r) => r.id)).toEqual(["r3", "r1"]);
  });

  it("3. 경합: 숨긴 뒤 다시 채우기가 옛 배열 [r1,r2,r3] 사본에 써도 결과 [r1,r3]", async () => {
    await hideReviewEverywhere("r2");

    const reviews = [
      { id: "r1", rating: 5, body: "좋아요1", createdAt: "2026-10-16T10:00:00.000Z", isSample: false, visible: true },
      { id: "r2", rating: 5, body: "좋아요2", createdAt: "2026-10-16T10:01:00.000Z", isSample: false, visible: true },
      { id: "r3", rating: 5, body: "좋아요3", createdAt: "2026-10-16T10:02:00.000Z", isSample: false, visible: true },
    ];
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ payload: reviews, updated_at: new Date().toISOString() }],
    } as any);

    const res = await listPublicReviews();
    expect(res.items.map((r) => r.id)).toEqual(["r3", "r1"]);
  });

  it("4. Redis 실패 → 10분 이내 메모리 사용 → 그것도 없으면 Supabase reviews:hidden 사용", async () => {
    await hideReviewEverywhere("r-memo");

    redisThrowError = true;

    const hiddenFromMem = await getHiddenReviewIds();
    expect(hiddenFromMem.has("r-memo")).toBe(true);

    _resetHiddenReviewsForTests();
    globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes("reviews%3Ahidden")) {
        return {
          ok: true,
          json: async () => [{ payload: ["r-supa"], updated_at: new Date().toISOString() }],
        };
      }
      return { ok: false };
    });

    const hiddenFromSupa = await getHiddenReviewIds();
    expect(hiddenFromSupa.has("r-supa")).toBe(true);
  });

  it("5. unhideReview('r2') → 다시 보임", async () => {
    const reviews = [
      { id: "r1", rating: 5, body: "1", createdAt: "2026-10-16T10:00:00.000Z", isSample: false, visible: true },
      { id: "r2", rating: 5, body: "2", createdAt: "2026-10-16T10:01:00.000Z", isSample: false, visible: true },
    ];
    await cachedPublicRead("reviews:all", async () => reviews);

    await hideReviewEverywhere("r2");
    let res = await listPublicReviews();
    expect(res.items.map((r) => r.id)).toEqual(["r1"]);

    await unhideReview("r2");
    res = await listPublicReviews();
    expect(res.items.map((r) => r.id)).toEqual(["r2", "r1"]);
  });

  it("6. deleteReview / moderateReview(hide) 및 approve/show 동작 검증", async () => {
    const mockDelete = vi.fn().mockResolvedValue(undefined);
    const mockUpdate = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(firestore, "collection").mockReturnValue({
      doc: (_id: string) => ({
        delete: mockDelete,
        get: vi.fn().mockResolvedValue({ exists: true, data: () => ({ id: "r-x", source: "own" }) }),
        update: mockUpdate,
      }),
    } as any);

    await deleteReview("r-del");
    expect(redisSet.has("r-del")).toBe(true);

    await moderateReview("r-mod", "hide");
    expect(redisSet.has("r-mod")).toBe(true);

    await moderateReview("r-mod", "approve");
    expect(redisSet.has("r-mod")).toBe(false);
  });
});
