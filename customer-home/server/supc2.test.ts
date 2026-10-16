import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import express from "express"; import http from "http"; import type { AddressInfo } from "net";
import { getPublishedProducts, listAllAdminProducts, _resetCatalogInFlightForTests } from "./db/catalog.js";
import { _resetMemoryCatalogCache, invalidateCatalogCache, getCatalogGeneration, _resetCatalogGenerationForTests } from "./db/catalogCache.js";
import { tripFirestoreBreaker, closeFirestoreBreaker, _resetFirestoreBreakerForTests } from "./db/firestoreBreaker.js";
import { cachedPublicRead, _resetMemoryPublicReadCache } from "./db/publicReadCache.js";
import { registerCronPublicRoutes } from "./_core/cronPublicRoutes.js"; import * as pubRef from "./db/publicRefresh.js"; import { ENV } from "./_core/env.js";

const redisStore = new Map<string, any>();
vi.mock("@upstash/redis", () => ({
  Redis: class {
    async get(k: string) { return redisStore.get(k) ?? null; }
    async set(k: string, v: any, o?: any) {
      if (o?.nx && redisStore.has(k)) return null;
      let parsed = v;
      try { if (typeof v === "string") parsed = JSON.parse(v); } catch {}
      redisStore.set(k, parsed);
      return "OK";
    }
    async del(k: string) { redisStore.delete(k); return 1; }
  },
}));

let firestoreGetCount = 0;
let mockProducts = [{ id: "p1", name: "아이콘 정수기 2", visible: true, sortOrder: 1, version: 1, monthlyFee: 31900 }];
let firestoreDelayMs = 0;

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (col: string) => ({
      get: async () => {
        if (firestoreDelayMs > 0) await new Promise((r) => setTimeout(r, firestoreDelayMs));
        firestoreGetCount++;
        if (col === "products") return { docs: mockProducts.map((p) => ({ id: p.id, data: () => ({ ...p }) })) };
        if (col === "productRentalPlans") return { docs: mockProducts.map((p) => ({ id: `plan-${p.id}`, data: () => ({ productId: p.id, term: "3년", monthlyFee: p.monthlyFee }) })) };
        if (col === "productPositions") return { docs: [{ id: "pos-1", data: () => ({ productId: "p1", breakpoint: "desktop", leftPercent: "50", topPercent: "50" }) }] };
        return { docs: [] };
      },
      doc: () => ({ get: async () => ({ exists: false, data: () => ({}) }) }),
    }),
    runTransaction: async (fn: any) => fn({
      get: async () => ({ exists: true, data: () => ({ version: 1 }) }),
      update: () => {}, set: () => {},
    }),
  },
}));

const supabaseUpsertRows: any[] = [];
const supabaseSnapshotMap = new Map<string, { payload: any; updated_at: string }>();
vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => true,
  getSupabaseClient: () => ({
    from: () => ({
      upsert: async (row: any) => {
        supabaseUpsertRows.push(row);
        supabaseSnapshotMap.set(row.key, { payload: row.payload, updated_at: row.updated_at });
        return { error: null };
      },
    }),
  }),
}));

describe("SUP5C2: 카탈로그 가격 동결 해소 및 무결성 검증", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    redisStore.clear();
    supabaseUpsertRows.length = 0;
    supabaseSnapshotMap.clear();
    firestoreGetCount = 0;
    firestoreDelayMs = 0;
    mockProducts = [{ id: "p1", name: "아이콘 정수기 2", visible: true, sortOrder: 1, version: 1, monthlyFee: 31900 }];
    _resetMemoryCatalogCache(); _resetCatalogInFlightForTests(); _resetCatalogGenerationForTests();
    _resetFirestoreBreakerForTests(); _resetMemoryPublicReadCache();
    ENV.cronSecret = "test-secret-32-chars-long-token"; ENV.supabaseUrl = "https://mock.supabase.co";
    ENV.supabaseServiceRoleKey = "mock-key"; ENV.upstashRedisRestUrl = "https://mock.upstash.io";
    ENV.upstashRedisRestToken = "mock-token";

    globalThis.fetch = (async (input: any, init?: any) => {
      const url = String(input);
      if (url.includes("127.0.0.1") || url.includes("localhost")) return originalFetch(input, init);
      for (const [key, val] of supabaseSnapshotMap.entries()) {
        if (url.includes(`key=eq.${encodeURIComponent(key)}`)) {
          return new Response(JSON.stringify([val]), { status: 200, headers: { "Content-Type": "application/json" } });
        }
      }
      return new Response(JSON.stringify([]), { status: 200, headers: { "Content-Type": "application/json" } });
    }) as any;
  });

  afterEach(() => { globalThis.fetch = originalFetch; vi.restoreAllMocks(); });

  it("1. 12시간 안 사본 + 가격 변경(invalidateCatalogCache) → 다음 공개·관리자 조회에 새 가격(Firestore 3회), 사본 updated_at 새 적재 시각", async () => {
    const oldTime = new Date(Date.now() - 3600 * 1000).toISOString();
    supabaseSnapshotMap.set("catalog", { payload: [{ id: "p1", name: "옛날 제품", visible: true, sortOrder: 1, version: 1, monthlyFee: 31900 }], updated_at: oldTime });
    mockProducts = [{ id: "p1", name: "아이콘 2 (새가격)", visible: true, sortOrder: 1, version: 2, monthlyFee: 35900 }];

    await invalidateCatalogCache();
    expect(firestoreGetCount).toBe(3);

    const pub = await getPublishedProducts();
    const admin = await listAllAdminProducts();
    expect(pub[0].monthlyFee).toBe(35900);
    expect(admin[0].monthlyFee).toBe(35900);
    expect(firestoreGetCount).toBe(3);

    const lastUpsert = supabaseUpsertRows.find((r) => r.key === "catalog");
    expect(lastUpsert).toBeDefined();
    expect(new Date(lastUpsert.updated_at).getTime()).toBeGreaterThan(new Date(oldTime).getTime());
  });

  it("2. 관리자 목록에 숨긴 제품 포함, 공개 목록엔 제외", async () => {
    mockProducts = [
      { id: "p1", name: "공개 제품", visible: true, sortOrder: 1, version: 1, monthlyFee: 10000 },
      { id: "p2", name: "숨긴 제품", visible: false, sortOrder: 2, version: 1, monthlyFee: 20000 },
    ];
    await invalidateCatalogCache();
    const pub = await getPublishedProducts();
    const admin = await listAllAdminProducts();
    expect(pub.map((p) => p.id)).toEqual(["p1"]);
    expect(admin.map((p) => p.id)).toEqual(["p1", "p2"]);
  });

  it("3. 사본 적중 시 사본 다시 쓰기 0회", async () => {
    supabaseSnapshotMap.set("catalog", {
      payload: [{ id: "p1", name: "사본 제품", visible: true, sortOrder: 1, version: 1, monthlyFee: 31900, specs: ["", ""], rentalPlans: {}, tags: [], positions: {} }],
      updated_at: new Date(Date.now() - 1800 * 1000).toISOString(),
    });
    const pub = await getPublishedProducts();
    expect(pub).toHaveLength(1);
    expect(firestoreGetCount).toBe(0);
    const catalogUpserts = supabaseUpsertRows.filter((r) => r.key === "catalog");
    expect(catalogUpserts).toHaveLength(0);
  });

  it("4. product:x 사본 1시간 전 + 신선 캐시 없음 → Firestore 상세 1회(사본을 신선으로 안 씀)", async () => {
    supabaseSnapshotMap.set("product:p1", {
      payload: { id: "p1", name: "옛날 상세 사본" },
      updated_at: new Date(Date.now() - 3600 * 1000).toISOString(),
    });
    let firestoreDocLoads = 0;
    const loader = async () => { firestoreDocLoads++; return { id: "p1", name: "최신 Firestore 상세" }; };
    const res = await cachedPublicRead("product:p1", loader);
    expect(firestoreDocLoads).toBe(1);
    expect(res.name).toBe("최신 Firestore 상세");
  });

  it("5. 차단기 열림 → 크론 200·degraded", async () => {
    await tripFirestoreBreaker("outage-test");
    const app = express();
    registerCronPublicRoutes(app);
    const server = http.createServer(app);
    await new Promise<void>((r) => server.listen(0, r));
    const port = (server.address() as AddressInfo).port;
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/cron/refresh-public`, {
        method: "POST", headers: { Authorization: `Bearer ${ENV.cronSecret}` },
      });
      expect(res.status).toBe(200);
      const data = (await res.json()) as any;
      expect(data.ok).toBe(false);
      expect(data.degraded).toBe(true);
      expect(data.catalog).toBe(false);
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
      await closeFirestoreBreaker();
    }
  });

  it("6. 무효화 중 늦게 끝난 inFlight 결과가 catalog:v1 에 안 써짐", async () => {
    mockProducts = [{ id: "p-stale", name: "stale in-flight", visible: true, sortOrder: 1, version: 1, monthlyFee: 11111 }];
    firestoreDelayMs = 100;
    const slowInFlight = getPublishedProducts();
    await new Promise((r) => setTimeout(r, 20));

    mockProducts = [{ id: "p-fresh", name: "fresh updated", visible: true, sortOrder: 1, version: 2, monthlyFee: 99999 }];
    firestoreDelayMs = 0;
    await invalidateCatalogCache();

    await slowInFlight;
    const redisCatalog = redisStore.get("catalog:v1");
    expect(redisCatalog).toBeFalsy();
  });

  it("7. Redis 끄고 같은 서버 동시 5요청 → Firestore 3회(inFlight 효과 분리)", async () => {
    ENV.upstashRedisRestUrl = "";
    _resetMemoryCatalogCache();
    _resetCatalogInFlightForTests();
    firestoreGetCount = 0;
    const results = await Promise.all([
      getPublishedProducts(), getPublishedProducts(), getPublishedProducts(),
      getPublishedProducts(), getPublishedProducts(),
    ]);
    expect(results).toHaveLength(5);
    expect(firestoreGetCount).toBe(3);
  });
});
