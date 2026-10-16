import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getPublishedProducts, _resetCatalogInFlightForTests } from "./db/catalog.js";
import {
  _resetMemoryCatalogCache,
  getCachedCatalogProducts,
  setCachedCatalogProducts,
} from "./db/catalogCache.js";
import {
  refreshAfterCatalogMutation,
  _resetCatalogRefreshForTests,
} from "./db/catalogRefresh.js";
import * as pubRef from "./db/publicRefresh.js";
import {
  tripFirestoreBreaker,
  closeFirestoreBreaker,
  _resetFirestoreBreakerForTests,
} from "./db/firestoreBreaker.js";
import { withLoadLock, _resetLoadLockForTests } from "./db/loadLock.js";
import * as prc from "./db/publicReadCache.js";
import { buildCatalogMaps } from "./db/catalogMaps.js";
import { mapDocToCatalogProduct } from "./db/catalog.js";
import { getStaleCatalogProducts } from "./db/catalogCache.js";
import { ENV } from "./_core/env.js";
import { firestore } from "./_core/firestore.js";

const redisStore = new Map<string, any>();
const redisDelCalls: string[] = [];

vi.mock("@upstash/redis", () => ({
  Redis: class {
    async get(k: string) {
      const val = redisStore.get(k);
      return val !== undefined ? val : null;
    }
    async set(k: string, v: any, o?: any) {
      if (o?.nx && redisStore.has(k)) return null;
      let parsed = v;
      try {
        if (typeof v === "string") parsed = JSON.parse(v);
      } catch {
        // keep as is
      }
      redisStore.set(k, parsed);
      return "OK";
    }
    async del(k: string) {
      redisDelCalls.push(k);
      redisStore.delete(k);
      return 1;
    }
  },
}));

let firestoreGetCount = 0;
let firestoreShouldFail = false;
const collectionCounts: Record<string, number> = {};

const mockRawProducts = [
  {
    id: "p1",
    name: "아이콘 정수기 2",
    visible: true,
    sortOrder: 1,
    version: 1,
    monthlyFee: 31900,
  },
];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => ({
      get: async () => {
        firestoreGetCount++;
        collectionCounts[colName] = (collectionCounts[colName] || 0) + 1;
        if (firestoreShouldFail) {
          const err = new Error("8 RESOURCE_EXHAUSTED: Quota exceeded");
          (err as any).code = 8;
          throw err;
        }
        if (colName === "products") {
          return {
            docs: mockRawProducts.map((p) => ({
              id: p.id,
              data: () => ({ ...p }),
            })),
          };
        }
        if (colName === "productRentalPlans") {
          return {
            docs: [
              {
                id: "plan-1",
                data: () => ({ productId: "p1", term: "3년", monthlyFee: 31900 }),
              },
            ],
          };
        }
        if (colName === "productPositions") {
          return {
            docs: [
              {
                id: "pos-1",
                data: () => ({ productId: "p1", breakpoint: "desktop", leftPercent: "50", topPercent: "50" }),
              },
            ],
          };
        }
        return { docs: [] };
      },
      doc: () => ({
        get: async () => ({ exists: false, data: () => ({}) }),
      }),
    }),
  },
}));

let supabaseUpsertRows: any[] = [];
let supabaseUpsertShouldFail = false;

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => true,
  getSupabaseClient: () => ({
    from: () => ({
      upsert: async (row: any) => {
        if (supabaseUpsertShouldFail) {
          return { error: new Error("SUPABASE_UPSERT_FAILED") };
        }
        supabaseUpsertRows.push(row);
        return { error: null };
      },
    }),
  }),
}));

describe("SUP5C: 카탈로그 Supabase 사본 먼저 읽기, 서버 간 잠금, 제품 상세 보관본 유지, 갱신 결과 보고", () => {
  const originalFetch = globalThis.fetch;
  let supabaseCatalogSnapshot: { payload: any; updated_at: string } | null = null;
  let fetchDeleteUrls: string[] = [];

  beforeEach(() => {
    vi.clearAllMocks();
    redisStore.clear();
    redisDelCalls.length = 0;
    fetchDeleteUrls.length = 0;
    supabaseUpsertRows = [];
    supabaseUpsertShouldFail = false;
    firestoreGetCount = 0;
    firestoreShouldFail = false;
    supabaseCatalogSnapshot = null;
    for (const k of Object.keys(collectionCounts)) delete collectionCounts[k];

    _resetMemoryCatalogCache();
    _resetCatalogInFlightForTests();
    _resetCatalogRefreshForTests();
    _resetFirestoreBreakerForTests();
    _resetLoadLockForTests();

    ENV.supabaseUrl = "https://mock.supabase.co";
    ENV.supabaseServiceRoleKey = "mock-key";
    ENV.upstashRedisRestUrl = "https://mock.upstash.io";
    ENV.upstashRedisRestToken = "mock-token";

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";

      if (method === "DELETE") {
        fetchDeleteUrls.push(url);
        return new Response(JSON.stringify({}), { status: 200 });
      }

      if (url.includes("/rest/v1/public_snapshots") && url.includes("key=eq.catalog")) {
        if (supabaseCatalogSnapshot) {
          return new Response(JSON.stringify([supabaseCatalogSnapshot]), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({}), { status: 200 });
    }) as any;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("1. 메모리·Redis 비고 Supabase 카탈로그 사본 1시간 전 → Firestore get 0회", async () => {
    supabaseCatalogSnapshot = {
      payload: [
        {
          id: "p1",
          name: "아이콘 정수기 2 (Supabase)",
          visible: true,
          sortOrder: 1,
          version: 1,
          monthlyFee: 31900,
          specs: ["", ""],
          rentalPlans: {},
          tags: [],
          positions: {},
        },
      ],
      updated_at: new Date(Date.now() - 3600 * 1000).toISOString(),
    };

    const res = await getPublishedProducts();
    expect(firestoreGetCount).toBe(0);
    expect(res).toHaveLength(1);
    expect(res[0].id).toBe("p1");

    // 메모리 캐시에 적재되었는지 확인
    const cachedMem = await getCachedCatalogProducts();
    expect(cachedMem).toHaveLength(1);
    expect(firestoreGetCount).toBe(0);
  });

  it("2. 13시간 전 사본 → get 3회 (products·plans·positions 컬렉션 3개, 1번씩)", async () => {
    supabaseCatalogSnapshot = {
      payload: [
        {
          id: "p1",
          name: "오래된 사본",
          visible: true,
          sortOrder: 1,
          version: 1,
        },
      ],
      updated_at: new Date(Date.now() - 13 * 3600 * 1000).toISOString(),
    };

    const res = await getPublishedProducts();
    // 12시간 초과이므로 Supabase 사본 무시하고 Firestore 3개 컬렉션 1회씩 읽기
    expect(firestoreGetCount).toBe(3);
    expect(collectionCounts["products"]).toBe(1);
    expect(collectionCounts["productRentalPlans"]).toBe(1);
    expect(collectionCounts["productPositions"]).toBe(1);
    expect(res).toHaveLength(1);
    expect(res[0].id).toBe("p1");
  });

  it("3. 서버 3개 흉내 동시 → 컬렉션 get 총 3회 (1번만 실행되고 나머지는 Redis 수신)", async () => {
    const makeServerLoader = () => async () => {
      const [productSnap, planSnap, posSnap] = await Promise.all([
        firestore.collection("products").get(),
        firestore.collection("productRentalPlans").get(),
        firestore.collection("productPositions").get(),
      ]);
      const { plansByProduct, positionsByProduct } = buildCatalogMaps(planSnap, posSnap);
      const list = productSnap.docs.map((doc) =>
        mapDocToCatalogProduct(doc.id, doc.data(), plansByProduct, positionsByProduct)
      );
      await setCachedCatalogProducts(list);
      return list;
    };

    const [s1, s2, s3] = await Promise.all([
      withLoadLock("catalog", makeServerLoader(), getStaleCatalogProducts, { pollIntervalMs: 50, maxWaitMs: 2000 }),
      withLoadLock("catalog", makeServerLoader(), getStaleCatalogProducts, { pollIntervalMs: 50, maxWaitMs: 2000 }),
      withLoadLock("catalog", makeServerLoader(), getStaleCatalogProducts, { pollIntervalMs: 50, maxWaitMs: 2000 }),
    ]);

    expect(firestoreGetCount).toBe(3);
    expect(s1).toHaveLength(1);
    expect(s2).toHaveLength(1);
    expect(s3).toHaveLength(1);
    expect(s1[0].id).toBe("p1");
    expect(s2[0].id).toBe("p1");
    expect(s3[0].id).toBe("p1");
  });

  it("4. 같은 서버 동시 5요청 → inFlight 로 Firestore get 총 3회 (1회 실행)", async () => {
    const results = await Promise.all([
      getPublishedProducts(),
      getPublishedProducts(),
      getPublishedProducts(),
      getPublishedProducts(),
      getPublishedProducts(),
    ]);

    expect(results).toHaveLength(5);
    results.forEach((r) => {
      expect(r).toHaveLength(1);
      expect(r[0].id).toBe("p1");
    });
    expect(firestoreGetCount).toBe(3);
    expect(collectionCounts["products"]).toBe(1);
    expect(collectionCounts["productRentalPlans"]).toBe(1);
    expect(collectionCounts["productPositions"]).toBe(1);
  });

  it("5. refreshAfterCatalogMutation → product:* 보관본·사본 DELETE 0회", async () => {
    const deleteStaleSpy = vi.spyOn(prc, "deletePublicReadStale");

    const res = await refreshAfterCatalogMutation();
    expect(res.ok).toBe(true);

    // deletePublicReadStale 호출 없음
    expect(deleteStaleSpy).toHaveBeenCalledTimes(0);

    // Redis del 중 pub:v1:stale:product:* 없음
    const productRedisDels = redisDelCalls.filter((k) => k.includes("pub:v1:stale:product"));
    expect(productRedisDels).toHaveLength(0);

    // Supabase DELETE 호출 중 product:* 없음
    const productSnapshotDeletes = fetchDeleteUrls.filter((u) => u.includes("public_snapshots") && u.includes("product:"));
    expect(productSnapshotDeletes).toHaveLength(0);
  });

  it("6. 차단기 열림 → invalidate 0회 & ok false reason breaker", async () => {
    const invalidateSpy = vi.spyOn(prc, "invalidatePublicRead");

    // Positive control: when breaker is closed, invalidatePublicRead is called
    await closeFirestoreBreaker();
    const okRes = await refreshAfterCatalogMutation();
    expect(okRes.ok).toBe(true);
    expect(invalidateSpy).toHaveBeenCalledTimes(1);

    invalidateSpy.mockClear();
    await tripFirestoreBreaker("outage-test");

    const res = await refreshAfterCatalogMutation();
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("breaker");
    expect(invalidateSpy).toHaveBeenCalledTimes(0);
  });

  it("7. getPublishedProducts 실패 → ok false 반환", async () => {
    firestoreShouldFail = true;

    const res = await refreshAfterCatalogMutation();
    expect(res.ok).toBe(false);
    expect(res.reason).toBeDefined();
  });

  it("8. publicRefresh.refreshAllPublic 에서 catalog 갱신 결과 반영", async () => {
    vi.spyOn(pubRef, "refreshPublicKey").mockResolvedValue({ ok: true });

    // 8-1. 정상 시 catalog: true
    const normalRes = await pubRef.refreshAllPublic();
    expect(normalRes.catalog).toBe(true);

    // 8-2. 차단기 열렸을 시 catalog: false & breaker & degraded: true
    await tripFirestoreBreaker("outage-for-cron");
    const breakerRes = await pubRef.refreshAllPublic();
    expect(breakerRes.catalog).toBe(false);
    expect(breakerRes.catalogReason).toBe("breaker");
    expect(breakerRes.degraded).toBe(true);
  });
});
