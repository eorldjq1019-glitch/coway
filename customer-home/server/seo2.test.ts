import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { pingIndexNow, getIndexNowStatus, _resetIndexNowForTests, SITE } from "./seo/indexNow.js";
import { refreshAllPublic } from "./db/publicRefresh.js";
import { ENV } from "./_core/env.js";

const redisStore = new Map<string, any>();
let firestoreCallCount = 0, mockCatalogProducts: any[] | null = null, mockCategoryTree: any[] | null = null;
let indexNowPayloads: any[] = [], fetchStatus = 200, fetchCalls = 0;
let mockGuides: any[] = [];

vi.mock("@upstash/redis", () => ({
  Redis: class {
    async get(k: string) { return redisStore.get(k) ?? null; }
    async set(k: string, v: any) { redisStore.set(k, v); return "OK"; }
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
      return Object.keys(obj).length;
    }
    async hdel(k: string, ...fields: string[]) {
      const h = redisStore.get(k);
      if (h) fields.forEach((f) => delete h[f]);
      return fields.length;
    }
  },
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => {
      firestoreCallCount++;
      return {
        get: vi.fn(async () => { firestoreCallCount++; return { docs: [] }; }),
        limit: vi.fn(() => ({ get: vi.fn(async () => { firestoreCallCount++; return { docs: [] }; }) })),
        doc: vi.fn(() => ({ get: vi.fn(async () => { firestoreCallCount++; return { exists: false, data: () => ({}) }; }) })),
      };
    }),
  },
}));

vi.mock("./db/catalogCache.js", () => ({ getCachedCatalogProducts: vi.fn(async () => mockCatalogProducts) }));
vi.mock("./db/supabaseSnapshots.js", () => ({ pullSnapshot: vi.fn(async (k: string) => (k === "categories:public" ? mockCategoryTree : null)) }));
vi.mock("./_core/supabase.js", () => ({ isSupabaseConfigured: () => true, getSupabaseClient: () => ({}) }));
vi.mock("./db/catalogRefresh.js", () => ({ refreshAfterCatalogMutation: vi.fn(async () => ({ ok: true })) }));
vi.mock("./db/hiddenReviews.js", () => ({ pushHiddenReviewsSnapshot: vi.fn(async () => true) }));
vi.mock("./db/publicReadPrime.js", async (importOriginal) => {
  const actual = (await importOriginal()) as any;
  return { ...actual, getActiveLoader: vi.fn(() => async () => ({})) };
});
vi.mock("../shared/guides/index.js", () => ({
  getPublishedGuides: vi.fn(() => mockGuides),
}));

describe("SEO2: IndexNow ping and status", () => {
  const originalFetch = globalThis.fetch, originalVercelEnv = process.env.VERCEL_ENV;

  beforeEach(() => {
    vi.clearAllMocks();
    redisStore.clear();
    indexNowPayloads = [];
    mockGuides = [];
    fetchCalls = 0;
    fetchStatus = 200;
    firestoreCallCount = 0;
    _resetIndexNowForTests();
    process.env.VERCEL_ENV = "production";
    ENV.upstashRedisRestUrl = "https://mock.upstash.io";
    ENV.upstashRedisRestToken = "mock-token";
    mockCatalogProducts = [{ id: "p1", name: "아이콘 정수기", visible: true, updatedAt: "2026-10-16T00:00:00.000Z" }];
    mockCategoryTree = [{ id: "c1", slug: "water", name: "정수기", visible: true, children: [] }];

    globalThis.fetch = vi.fn().mockImplementation(async (url: string, init?: any) => {
      if (String(url).includes("api.indexnow.org")) {
        fetchCalls++;
        if (init?.body) indexNowPayloads.push(JSON.parse(init.body));
        return {
          ok: fetchStatus === 200 || fetchStatus === 202,
          status: fetchStatus,
          headers: new Headers(),
          json: async () => ({}),
          text: async () => "",
        };
      }
      return { ok: true, json: async () => [] };
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    process.env.VERCEL_ENV = originalVercelEnv;
  });

  it("1. 운영 아님 → not_production·fetch 0", async () => {
    process.env.VERCEL_ENV = "preview";
    const res = await pingIndexNow({ manual: false });
    expect(res.skipped).toBe("not_production");
    expect(fetchCalls).toBe(0);
  });

  it("2. 첫 실행 → 전체 주소 전송·sig 저장", async () => {
    const res = await pingIndexNow({ manual: false });
    expect(res.ok).toBe(true);
    expect(res.sent).toBe(5);
    expect(fetchCalls).toBe(1);
    expect(indexNowPayloads[0].urlList).toHaveLength(5);
    expect(redisStore.get("seo:indexnow:sig")?.[`${SITE}/product/p1`]).toBe("2026-10-16T00:00:00.000Z");
  });

  it("3. 다음 실행 변경 없음 → sent 0·fetch 0", async () => {
    await pingIndexNow({ manual: false });
    expect(fetchCalls).toBe(1);
    const res = await pingIndexNow({ manual: false });
    expect(res.ok).toBe(true);
    expect(res.sent).toBe(0);
    expect(fetchCalls).toBe(1);
  });

  it("4. 제품 1개 updatedAt 변경 → urlList 1개", async () => {
    await pingIndexNow({ manual: false });
    mockCatalogProducts = [{ id: "p1", name: "아이콘 정수기", visible: true, updatedAt: "2026-10-17T12:00:00.000Z" }];
    const res = await pingIndexNow({ manual: false });
    expect(res.ok).toBe(true);
    expect(res.sent).toBe(1);
    expect(fetchCalls).toBe(2);
    expect(indexNowPayloads[1].urlList).toEqual([`${SITE}/product/p1`]);
  });

  it("5. 제품 삭제 → 그 주소 포함·sig 필드 삭제", async () => {
    await pingIndexNow({ manual: false });
    mockCatalogProducts = [];
    const res = await pingIndexNow({ manual: false });
    expect(res.ok).toBe(true);
    expect(res.sent).toBe(1);
    expect(indexNowPayloads[1].urlList).toEqual([`${SITE}/product/p1`]);
    expect(redisStore.get("seo:indexnow:sig")?.[`${SITE}/product/p1`]).toBeUndefined();
  });

  it("6. 429 → sig 갱신 안 함", async () => {
    await pingIndexNow({ manual: false });
    mockCatalogProducts = [
      { id: "p1", name: "아이콘 정수기", visible: true, updatedAt: "2026-10-16T00:00:00.000Z" },
      { id: "p2", name: "공기청정기", visible: true, updatedAt: "2026-10-17T00:00:00.000Z" },
    ];
    fetchStatus = 429;
    const res = await pingIndexNow({ manual: false });
    expect(res.ok).toBe(false);
    expect(res.status).toBe(429);
    expect(redisStore.get("seo:indexnow:sig")?.[`${SITE}/product/p2`]).toBeUndefined();
  });

  it("7. 수동 4번째 → daily_limit", async () => {
    await pingIndexNow({ manual: true });
    await pingIndexNow({ manual: true });
    await pingIndexNow({ manual: true });
    const res4 = await pingIndexNow({ manual: true });
    expect(res4.skipped).toBe("daily_limit");
    const status = await getIndexNowStatus();
    expect(status.remainingManual).toBe(0);
  });

  it("8. 캐시 없음 → no_cache·Firestore 호출 0(firestore 목 호출 0 단언)", async () => {
    mockCatalogProducts = null;
    mockCategoryTree = null;
    firestoreCallCount = 0;
    const res = await pingIndexNow({ manual: false });
    expect(res.skipped).toBe("no_cache");
    expect(firestoreCallCount).toBe(0);
  });

  it("9. refreshAllPublic 이 알림 실패해도 ok 판정 그대로", async () => {
    fetchStatus = 500;
    const res = await refreshAllPublic();
    expect(res.catalog).toBe(true);
    expect(res.keys["categories:public"].ok).toBe(true);
    expect(res.indexNow).toBeDefined();
  });

  it("10. 등록부에 게시 글 1편을 목으로 넣으면 첫 실행 전송 목록에 /guide·/guide/{slug} 가 포함", async () => {
    mockGuides = [{ slug: "water-purifier-guide", updatedAt: "2026-10-19T00:00:00.000Z" } as any];
    const res = await pingIndexNow({ manual: false });
    expect(res.ok).toBe(true);
    expect(fetchCalls).toBe(1);
    const sent = indexNowPayloads[0].urlList;
    expect(sent).toContain(`${SITE}/guide`);
    expect(sent).toContain(`${SITE}/guide/water-purifier-guide`);
    expect(sent).toHaveLength(7);
    expect(res.sent).toBe(7);
  });
});

