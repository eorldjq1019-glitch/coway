process.env.SUPABASE_URL = "https://mock.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY = "mock-key";
process.env.UPSTASH_REDIS_REST_URL = "https://mock.upstash.io";
process.env.UPSTASH_REDIS_REST_TOKEN = "mock-token";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { pushHiddenReviewsSnapshot, _resetHiddenReviewsForTests } from "./db/hiddenReviews.js";
import { _resetSnapshotPushMemoForTests, pullSnapshotStrict } from "./db/supabaseSnapshots.js";
import * as pubRef from "./db/publicRefresh.js";
import { ENV } from "./_core/env.js";

const redisStore = new Map<string, any>();
const pushedSnapshots: any[] = [];
let mockSupabaseResponse: { ok: boolean; status?: number; data?: any; throwError?: any } = { ok: true, data: [] };

vi.mock("@upstash/redis", () => ({
  Redis: class {
    async get(k: string) { return redisStore.get(k) ?? null; }
    async set(k: string, v: any) { redisStore.set(k, v); return "OK"; }
    async del(k: string) { redisStore.delete(k); return 1; }
    async sadd(k: string, m: string) {
      const s = redisStore.get(k) ?? new Set();
      s.add(m);
      redisStore.set(k, s);
      return 1;
    }
    async smembers(k: string) {
      const s = redisStore.get(k);
      return s instanceof Set ? Array.from(s) : Array.isArray(s) ? s : [];
    }
    async srem(k: string, m: string) {
      const s = redisStore.get(k);
      if (s instanceof Set) s.delete(m);
      return 1;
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

vi.mock("./db/catalog.js", () => ({ getPublishedProducts: () => Promise.resolve([]) }));
vi.mock("./_core/monitoring.js", () => ({ captureServerError: vi.fn() }));
vi.mock("./db/homeLayoutStore.js", () => ({
  loadPublishedHomeLayout: vi.fn(async () => ({ layout: {}, revisionId: null })),
}));

describe("FINAL5 — 숨긴 후기 사본 '행 없음' 은 빈 목록 검증", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(async () => {
    vi.clearAllMocks();
    redisStore.clear();
    pushedSnapshots.length = 0;
    mockSupabaseResponse = { ok: true, status: 200, data: [] };

    process.env.SUPABASE_URL = "https://mock.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "mock-key";
    process.env.UPSTASH_REDIS_REST_URL = "https://mock.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "mock-token";
    ENV.supabaseUrl = "https://mock.supabase.co";
    ENV.supabaseServiceRoleKey = "mock-key";
    ENV.upstashRedisRestUrl = "https://mock.upstash.io";
    ENV.upstashRedisRestToken = "mock-token";

    _resetHiddenReviewsForTests();
    _resetSnapshotPushMemoForTests();

    const { registerActiveLoader } = await import("./db/publicReadPrime.js");
    for (const k of ["categories:public", "banners:raw", "reviews:all", "sysconf:public", "growth:public", "pricing:rules"]) {
      registerActiveLoader(k, async () => ({}));
    }

    globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes("public_snapshots")) {
        if (mockSupabaseResponse.throwError) {
          throw mockSupabaseResponse.throwError;
        }
        return {
          ok: mockSupabaseResponse.ok,
          status: mockSupabaseResponse.status ?? (mockSupabaseResponse.ok ? 200 : 500),
          json: async () => mockSupabaseResponse.data,
        };
      }
      return { ok: true, json: async () => [] };
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("1. 행 없음(200 + 빈 배열 응답) → 재게시 hidden:true·사본 push 1회(Redis 집합 그대로)", async () => {
    mockSupabaseResponse = { ok: true, status: 200, data: [] };
    redisStore.set("pub:v1:hidden:reviews", new Set(["b"]));

    const res = await pubRef.refreshAllPublic();
    expect(res.hidden).toBe(true);

    const hiddenPushes = pushedSnapshots.filter((s) => s.key === "reviews:hidden");
    expect(hiddenPushes.length).toBe(1);
    expect(hiddenPushes[0].payload).toEqual(["b"]);
  });

  it("2. HTTP 500 → hidden:false·push 0", async () => {
    mockSupabaseResponse = { ok: false, status: 500, data: { message: "Internal Server Error" } };
    redisStore.set("pub:v1:hidden:reviews", new Set(["b"]));

    const res = await pubRef.refreshAllPublic();
    expect(res.hidden).toBe(false);

    pushedSnapshots.length = 0;
    const ok = await pushHiddenReviewsSnapshot();
    expect(ok).toBe(false);
    expect(pushedSnapshots.filter((s) => s.key === "reviews:hidden").length).toBe(0);
  });

  it("3. 시간 초과 → push 0", async () => {
    mockSupabaseResponse = { throwError: new DOMException("The operation was aborted.", "AbortError") };
    redisStore.set("pub:v1:hidden:reviews", new Set(["b"]));

    const res = await pubRef.refreshAllPublic();
    expect(res.hidden).toBe(false);

    pushedSnapshots.length = 0;
    const ok = await pushHiddenReviewsSnapshot();
    expect(ok).toBe(false);
    expect(pushedSnapshots.filter((s) => s.key === "reviews:hidden").length).toBe(0);
  });

  it("4. 행 있음 ['a'] + Redis ['b'] → push ['a','b']", async () => {
    mockSupabaseResponse = { ok: true, status: 200, data: [{ payload: ["a"] }] };
    redisStore.set("pub:v1:hidden:reviews", new Set(["b"]));

    const ok = await pushHiddenReviewsSnapshot();
    expect(ok).toBe(true);

    const hiddenPushes = pushedSnapshots.filter((s) => s.key === "reviews:hidden");
    expect(hiddenPushes.length).toBe(1);
    expect(hiddenPushes[0].payload).toEqual(expect.arrayContaining(["a", "b"]));
    expect(hiddenPushes[0].payload.length).toBe(2);

    const s = redisStore.get("pub:v1:hidden:reviews");
    const members = s instanceof Set ? Array.from(s) : Array.isArray(s) ? s : [];
    expect(members).toContain("a");
    expect(members).toContain("b");
  });

  it("5. pullSnapshotStrict 단위 시험: found 여부와 오류 throw 검증", async () => {
    mockSupabaseResponse = { ok: true, status: 200, data: [] };
    const notFound = await pullSnapshotStrict("reviews:hidden");
    expect(notFound).toEqual({ found: false });

    mockSupabaseResponse = { ok: true, status: 200, data: [{ payload: ["x", "y"] }] };
    const found = await pullSnapshotStrict<string[]>("reviews:hidden");
    expect(found).toEqual({ found: true, payload: ["x", "y"] });

    mockSupabaseResponse = { ok: false, status: 500, data: {} };
    await expect(pullSnapshotStrict("reviews:hidden")).rejects.toThrow("SUPABASE_FETCH_FAILED: 500");

    ENV.supabaseUrl = "";
    await expect(pullSnapshotStrict("reviews:hidden")).rejects.toThrow("SUPABASE_NOT_CONFIGURED");
  });
});
