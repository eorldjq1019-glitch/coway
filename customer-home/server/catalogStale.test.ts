import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  getCachedCatalogProducts,
  setCachedCatalogProducts,
  invalidateCatalogCache,
  getMemoryCatalogCache,
  getMemoryStaleCatalog,
  getRedisStaleCatalog,
  _resetMemoryCatalogCache,
} from "./db/catalogCache.js";

import { getPublishedProducts, CatalogUnavailableError } from "./db/catalog.js";
import { firestore } from "./_core/firestore.js";
import { ENV } from "./_core/env.js";

const mockRedisStore = new Map<string, string>();


vi.mock("@upstash/redis", () => {
  return {
    Redis: class {
      constructor() {}
      async get(key: string) {
        const val = mockRedisStore.get(key);
        return val ? JSON.parse(val) : null;
      }
      async set(key: string, val: string) {
        mockRedisStore.set(key, typeof val === "string" ? val : JSON.stringify(val));
        return "OK";
      }
      async del(key: string) {
        mockRedisStore.delete(key);
      }
    },
  };
});

let mockProducts: any[] = [];
let firestoreShouldFail = false;

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      collection: (colName: string) => ({
        get: async () => {
          if (firestoreShouldFail) {
            const err = new Error("8 RESOURCE_EXHAUSTED: Quota exceeded");
            (err as any).code = 8;
            throw err;
          }
          if (colName === "products") {
            return {
              docs: mockProducts.map((p) => ({
                id: p.id,
                data: () => ({ ...p }),
              })),
            };
          }
          return { docs: [] };
        },
        doc: () => ({
          get: async () => ({ exists: false, data: () => ({}) }),
        }),
      }),
    },
  };
});

describe("catalog stale fallback tests", () => {
  beforeEach(async () => {
    (ENV as any).upstashRedisRestUrl = "https://mock-redis.upstash.io";
    (ENV as any).upstashRedisRestToken = "mock-token";
    _resetMemoryCatalogCache();
    await invalidateCatalogCache();
    mockRedisStore.clear();
    firestoreShouldFail = false;
    mockProducts = [
      {
        id: "prod-1",
        name: "아이콘 정수기",
        visible: true,
        sortOrder: 1,
        monthlyFee: 31900,
      },
    ];
  });


  it("1. 첫 호출 성공 -> 캐시 비우기(invalidateCatalogCache) -> Firestore RESOURCE_EXHAUSTED -> 보관본 목록 반환", async () => {
    // 첫 호출 성공 (정상 로드 및 캐시/보관본 저장)
    const initialList = await getPublishedProducts();
    expect(initialList).toHaveLength(1);
    expect(initialList[0].id).toBe("prod-1");

    // 캐시 비우기 (최신 캐시만 무효화됨, 보관본은 유지)
    await invalidateCatalogCache();
    expect(getMemoryCatalogCache()).toBeNull();
    expect(mockRedisStore.has("catalog:v1")).toBe(false);
    expect(mockRedisStore.has("catalog:v1:stale")).toBe(true);

    // Firestore 장애 발생
    firestoreShouldFail = true;

    // getPublishedProducts 호출 시 CatalogUnavailableError 대신 stale 보관본 반환 (메모리 보관본에서)
    const fallbackList = await getPublishedProducts();
    expect(fallbackList).toHaveLength(1);
    expect(fallbackList[0].id).toBe("prod-1");

    // 메모리 보관본까지 비워졌을 때 Redis stale 에서 복원
    _resetMemoryCatalogCache();
    const redisFallbackList = await getPublishedProducts();
    expect(redisFallbackList).toHaveLength(1);
    expect(redisFallbackList[0].id).toBe("prod-1");
  });


  it("2. 보관본 없으면 CatalogUnavailableError throw", async () => {
    await invalidateCatalogCache();
    _resetMemoryCatalogCache();
    // Redis stale 보관본도 완전 제거된 상태
    mockRedisStore.delete("catalog:v1:stale");

    firestoreShouldFail = true;

    // 보관본이 전혀 없으면 에러 던짐
    await expect(getPublishedProducts()).rejects.toThrow(CatalogUnavailableError);
  });

});
