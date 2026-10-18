import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { pingIndexNow, _resetIndexNowForTests, buildPublicUrlList, SITE } from "./seo/indexNow.js";
import { refreshAllPublic } from "./db/publicRefresh.js";
import { ENV } from "./_core/env.js";
import * as guidesMod from "../shared/guides/index.js";

const redisStore = new Map<string, any>();
let firestoreCallCount = 0, mockCatalog: any[] | null = null, mockCategories: any[] | null = null;
let fetchCalls = 0, fetchStatus = 200, fetchHeaders: Record<string, string> = {}, payloads: any[] = [];
let redisThrowIncr = false;

vi.mock("@upstash/redis", () => ({
  Redis: class {
    async get(k: string) { return redisStore.get(k) ?? null; }
    async set(k: string, v: any) { redisStore.set(k, v); return "OK"; }
    async incr(k: string) {
      if (redisThrowIncr) throw new Error("REDIS_INCR_ERROR");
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

vi.mock("./db/catalogCache.js", () => ({ getCachedCatalogProducts: vi.fn(async () => mockCatalog) }));
vi.mock("./db/storeCategories.js", () => ({ getCachedCategoryTree: vi.fn(async () => mockCategories) }));
vi.mock("./db/catalogRefresh.js", () => ({ refreshAfterCatalogMutation: vi.fn(async () => ({ ok: true })) }));
vi.mock("./db/hiddenReviews.js", () => ({ pushHiddenReviewsSnapshot: vi.fn(async () => true) }));
vi.mock("./db/publicReadPrime.js", async (importOriginal) => {
  const actual = (await importOriginal()) as any;
  return { ...actual, getActiveLoader: vi.fn(() => null) };
});

describe("SEO2B: IndexNow 캐시 전용·25초 마감·분할·제한·허용 목록", () => {
  const originalFetch = globalThis.fetch, originalVercelEnv = process.env.VERCEL_ENV;

  beforeEach(() => {
    vi.clearAllMocks();
    redisStore.clear();
    firestoreCallCount = 0; fetchCalls = 0; fetchStatus = 200; fetchHeaders = {}; payloads = []; redisThrowIncr = false;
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
          headers: { get: (h: string) => fetchHeaders[h.toLowerCase()] ?? null },
          json: async () => ({}), text: async () => "",
        };
      }
      return { ok: true, json: async () => [] };
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch; process.env.VERCEL_ENV = originalVercelEnv; vi.useRealTimers();
  });

  it("1. 콜드 캐시(카테고리·카탈로그 모두 없음) → firestore 목 호출 0·no_cache", async () => {
    mockCatalog = null; mockCategories = null; firestoreCallCount = 0;
    const res = await pingIndexNow({ manual: false });
    expect(res.skipped).toBe("no_cache");
    expect(firestoreCallCount).toBe(0);
    expect(fetchCalls).toBe(0);
  });

  it("2. 10001 개 → fetch 2회", async () => {
    vi.spyOn(guidesMod, "getPublishedGuides").mockReturnValue([]);
    mockCategories = [];
    mockCatalog = Array.from({ length: 10001 }, (_, i) => ({ id: `p${i}`, visible: true, updatedAt: "2026-10-16T00:00:00.000Z" }));
    const res = await pingIndexNow({ manual: false });
    expect(res.ok).toBe(true);
    expect(fetchCalls).toBe(2);
    expect(payloads[0].urlList).toHaveLength(10000);
    expect(payloads[1].urlList).toHaveLength(4);
    expect(res.sent).toBe(10004);
  });

  it("3. 중복 주소 → 1회만", async () => {
    mockCategories = [{ id: "c1", slug: "water", name: "정수기", visible: true, children: [] }, { id: "c2", slug: "water", name: "정수기중복", visible: true, children: [] }];
    mockCatalog = [{ id: "p1", visible: true, updatedAt: "2026-10-16T00:00:00.000Z" }, { id: "p1", visible: true, updatedAt: "2026-10-16T00:00:00.000Z" }];
    const res = await pingIndexNow({ manual: false });
    expect(res.ok).toBe(true);
    expect(fetchCalls).toBe(1);
    const sent = payloads[0].urlList;
    expect(sent.length).toBe(new Set(sent).size);
    expect(sent.filter((u: string) => u === `${SITE}/c/water`)).toHaveLength(1);
    expect(sent.filter((u: string) => u === `${SITE}/product/p1`)).toHaveLength(1);
  });

  it("4. Redis INCR 오류 → limit_unavailable·fetch 0", async () => {
    redisThrowIncr = true;
    const res = await pingIndexNow({ manual: true });
    expect(res.ok).toBe(false);
    expect(res.skipped).toBe("limit_unavailable");
    expect(fetchCalls).toBe(0);
  });

  it("5. 429 Retry-After 120 → 잠금 저장, 다음 호출 retry_after", async () => {
    fetchStatus = 429; fetchHeaders["retry-after"] = "120";
    const res1 = await pingIndexNow({ manual: false });
    expect(res1.ok).toBe(false);
    expect(res1.status).toBe(429);
    expect(redisStore.get("seo:indexnow:retry_after")).toBe("locked");

    const res2 = await pingIndexNow({ manual: false });
    expect(res2.ok).toBe(false);
    expect(res2.skipped).toBe("retry_after");
    expect(fetchCalls).toBe(1);
  });

  it("6. 202 → 성공·sig 갱신", async () => {
    fetchStatus = 202;
    const res = await pingIndexNow({ manual: false });
    expect(res.ok).toBe(true);
    expect(res.status).toBe(202);
    expect(redisStore.get("seo:indexnow:sig")?.[`${SITE}/product/p1`]).toBe("2026-10-16T00:00:00.000Z");
  });

  it("7. 403 → sig 갱신 0", async () => {
    fetchStatus = 403;
    const res = await pingIndexNow({ manual: false });
    expect(res.ok).toBe(false);
    expect(res.status).toBe(403);
    expect(redisStore.get("seo:indexnow:sig")).toBeUndefined();
  });

  it("8. 숨김 카테고리·비공개 제품·/admin 주소 없음", () => {
    const cats = [
      { id: "c1", slug: "shown", name: "공개", visible: true, children: [] },
      { id: "c2", slug: "hidden", name: "숨김", visible: false, children: [] },
      { id: "c3", slug: "admin/leak", name: "관리자", visible: true, children: [] },
    ];
    const prods = [
      { id: "p1", visible: true, updatedAt: "2026-10-16T00:00:00.000Z" },
      { id: "p-hidden", visible: false }, { id: "p-zero", visible: 0 },
      { id: "admin-secret", visible: true }, { id: "consult/test", visible: true },
      { id: "portal/view", visible: true }, { id: "r/code", visible: true }, { id: "query?x=1", visible: true },
    ];
    const urls = buildPublicUrlList(prods, cats).map((e) => e.url);
    expect(urls).toContain(`${SITE}/c/shown`);
    expect(urls).toContain(`${SITE}/product/p1`);
    expect(urls).not.toContain(`${SITE}/c/hidden`);
    expect(urls).not.toContain(`${SITE}/product/p-hidden`);
    expect(urls).not.toContain(`${SITE}/product/p-zero`);
    for (const u of urls) {
      expect(u.includes("/admin") || u.includes("/consult") || u.includes("/portal") || u.includes("/r/") || u.includes("?")).toBe(false);
    }
  });

  it("8-1. IndexNow: 게시 0개면 /guide 없음, 게시 글 있을 때만 /guide 및 /guide/{slug} 서명 포함", () => {
    vi.spyOn(guidesMod, "getPublishedGuides").mockReturnValue([]);
    const entriesEmpty = buildPublicUrlList([], []);
    expect(entriesEmpty.map((e) => e.url)).not.toContain(`${SITE}/guide`);

    vi.spyOn(guidesMod, "getPublishedGuides").mockReturnValue([
      {
        slug: "guide-sample",
        title: "안내",
        description: "설명",
        published: true,
        publishedAt: "2026-10-19",
        updatedAt: "2026-10-19T00:00:00.000Z",
        author: "코웨이 공식대리점",
        reviewer: "코웨이 공식대리점",
        sources: [],
        bodyMd: "내용",
        faq: [],
        relatedCategorySlugs: [],
        relatedProductIds: [],
      },
    ]);

    const entriesPopulated = buildPublicUrlList([], []);
    const guideListEntry = entriesPopulated.find((e) => e.url === `${SITE}/guide`);
    expect(guideListEntry).toBeDefined();
    expect(guideListEntry?.sig).toBe("static");

    const guideItemEntry = entriesPopulated.find((e) => e.url === `${SITE}/guide/guide-sample`);
    expect(guideItemEntry).toBeDefined();
    expect(guideItemEntry?.sig).toBe("guide-sample+2026-10-19T00:00:00.000Z");
  });


  it("9. refreshAllPublic 이 키 하나가 30초 걸려도 약 25초에 반환·ok 판정 degraded(가짜 타이머)", async () => {
    vi.useFakeTimers();
    const { getActiveLoader } = await import("./db/publicReadPrime.js");
    (getActiveLoader as any).mockImplementation((k: string) => {
      if (k === "categories:public") return () => new Promise((resolve) => setTimeout(() => resolve(["cat-done"]), 30_000));
      return () => Promise.resolve(["quick-data"]);
    });

    const promise = refreshAllPublic();
    await vi.advanceTimersByTimeAsync(25_000);
    const res = await promise;
    expect(res.degraded).toBe(true);
    expect(res.keys["categories:public"].ok).toBe(false);
    expect(res.keys["categories:public"].reason).toBe("deadline");
  });
});
