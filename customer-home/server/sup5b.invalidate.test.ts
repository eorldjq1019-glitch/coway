import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  invalidatePublicRead,
  cachedPublicRead,
  _resetMemoryPublicReadCache,
} from "./db/publicReadCache.js";
import { createPromotionRule, updatePromotionRule } from "./db/business.rules.js";
vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(),
  },
}));
import { firestore } from "./_core/firestore.js";
import { ENV } from "./_core/env.js";

const redisStore = new Map<string, any>();
const redisCalls = {
  set: [] as Array<{ key: string; value: any }>,
  del: [] as string[],
};
const indexStore = new Map<string, Set<string>>();

vi.mock("@upstash/redis", () => ({
  Redis: class {
    async get(key: string) { return redisStore.get(key) ?? null; }
    async set(key: string, value: any) {
      redisCalls.set.push({ key, value });
      redisStore.set(key, value);
      return "OK";
    }
    async del(key: string) {
      redisCalls.del.push(key);
      redisStore.delete(key);
      return 1;
    }
    async sadd(key: string, member: string) {
      if (!indexStore.has(key)) indexStore.set(key, new Set());
      indexStore.get(key)!.add(member);
      return 1;
    }
    async smembers(key: string) {
      return Array.from(indexStore.get(key) || []);
    }
  },
}));

const mockUpsert = vi.fn();
vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => true,
  getSupabaseClient: () => ({
    from: () => ({ upsert: mockUpsert.mockResolvedValue({ error: null }) }),
  }),
}));

describe("SUP5B invalidate & refresh-before-delete", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    _resetMemoryPublicReadCache();
    redisStore.clear();
    indexStore.clear();
    redisCalls.set = [];
    redisCalls.del = [];
    ENV.supabaseUrl = "https://mock.supabase.co";
    ENV.supabaseServiceRoleKey = "mock-key";
    ENV.upstashRedisRestUrl = "https://mock.upstash.io";
    ENV.upstashRedisRestToken = "mock-token";
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.useRealTimers();
  });

  it("1. loader 성공 → Redis set / Supabase push 에 새 값, 삭제 0회", async () => {
    vi.spyOn(firestore, "collection").mockReturnValue({
      limit: () => ({
        get: vi.fn().mockResolvedValue({
          docs: [{ id: "cat-1", data: () => ({ slug: "cat-1", visible: true, order: 0 }) }],
        }),
      }),
    } as any);

    await invalidatePublicRead("categories");

    expect(redisCalls.del.filter((k) => k.includes("categories")).length).toBe(0);
    const setCall = redisCalls.set.find((c) => c.key === "pub:v1:categories:public");
    expect(setCall).toBeDefined();
    expect(mockUpsert).toHaveBeenCalledWith(
      expect.objectContaining({ key: "categories:public" })
    );
  });

  it("2. loader 실패(RESOURCE_EXHAUSTED) → 메모리/Redis 삭제, 다음 읽기는 Supabase 옛 사본", async () => {
    vi.spyOn(firestore, "collection").mockReturnValue({
      limit: () => ({
        get: vi.fn().mockRejectedValue(new Error("RESOURCE_EXHAUSTED")),
      }),
    } as any);

    redisStore.set("pub:v1:categories:public", JSON.stringify([{ id: "old-cat" }]));

    await invalidatePublicRead("categories");

    expect(redisCalls.del).toContain("pub:v1:categories:public");

    const oneHourAgo = new Date(Date.now() - 3600 * 1000).toISOString();
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ payload: [{ id: "old-cat-from-supabase" }], updated_at: oneHourAgo }],
    } as any);

    const result = await cachedPublicRead("categories:public", async () => {
      throw new Error("Firestore should not be called if snapshot is hit");
    });
    expect(result).toEqual([{ id: "old-cat-from-supabase" }]);
  });

  it("3. 다시 채우기 6초 소요 → 5초 타임아웃에 삭제 경로 진행", async () => {
    vi.useFakeTimers();
    vi.spyOn(firestore, "collection").mockReturnValue({
      limit: () => ({
        get: vi.fn().mockImplementation(() => new Promise((resolve) => setTimeout(resolve, 6000))),
      }),
    } as any);

    const invalidatePromise = invalidatePublicRead("categories");
    await vi.advanceTimersByTimeAsync(5500);
    await invalidatePromise;

    expect(redisCalls.del).toContain("pub:v1:categories:public");
  });

  it("4. invalidatePublicRead('product') → PUBLIC_KEYS 에 없으므로 다시 채우기 없이 삭제 경로", async () => {
    redisStore.set("pub:v1:product:p1", JSON.stringify({ id: "p1" }));
    await invalidatePublicRead("product");
    expect(redisCalls.del).toContain("pub:v1:product");
  });

  it("5. business.rules 쓰기 시 deletePublicReadStale 미호출 (다시 채우기가 갱신)", async () => {
    const mockAdd = vi.fn().mockResolvedValue({ id: "promo-1" });
    const mockUpdate = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(firestore, "collection").mockReturnValue({
      add: mockAdd,
      doc: () => ({ update: mockUpdate }),
      where: () => ({ limit: () => ({ get: vi.fn().mockResolvedValue({ docs: [] }) }) }),
      orderBy: () => ({ get: vi.fn().mockResolvedValue({ docs: [] }) }),
    } as any);

    await createPromotionRule({ name: "Promo 1", status: "active", priority: 1, conditionsJson: {}, benefitJson: {}, createdBy: "admin" });
    await updatePromotionRule("promo-1", { name: "Promo 1 Updated" });

    const staleDel = redisCalls.del.find((k) => k === "pub:v1:stale:growth:public");
    expect(staleDel).toBeUndefined();
  });
});
