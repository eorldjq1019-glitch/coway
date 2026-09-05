import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  getCachedCatalogProducts,
  setCachedCatalogProducts,
  invalidateCatalogCache,
  getMemoryCatalogCache,
  setMemoryCatalogCache,
} from "./db/catalogCache.js";

describe("catalogCache dual-layer caching", () => {
  beforeEach(async () => {
    await invalidateCatalogCache();
  });

  it("1. 인메모리 캐시 get / set / invalidate 동작 검증", () => {
    expect(getMemoryCatalogCache()).toBeNull();

    const mockProducts: any[] = [
      { id: "p1", name: "정수기", visible: true, sortOrder: 1, version: 1 },
      { id: "p2", name: "공기청정기", visible: true, sortOrder: 2, version: 1 },
    ];

    setMemoryCatalogCache(mockProducts);
    const cached = getMemoryCatalogCache();
    expect(cached).toHaveLength(2);
    expect(cached?.[0].id).toBe("p1");

    // invalidate
    invalidateCatalogCache();
    expect(getMemoryCatalogCache()).toBeNull();
  });

  it("2. getCachedCatalogProducts 인메모리 히트 시 반환 검증", async () => {
    const mockProducts: any[] = [
      { id: "p1", name: "정수기", visible: true, sortOrder: 1, version: 1 },
    ];
    await setCachedCatalogProducts(mockProducts);

    const hit = await getCachedCatalogProducts();
    expect(hit).toHaveLength(1);
    expect(hit?.[0].name).toBe("정수기");
  });

  it("3. invalidateCatalogCache 호출 시 인메모리 및 분산 캐시 무효화", async () => {
    const mockProducts: any[] = [
      { id: "p3", name: "비데", visible: true, sortOrder: 3, version: 1 },
    ];
    await setCachedCatalogProducts(mockProducts);
    expect(await getCachedCatalogProducts()).toHaveLength(1);

    await invalidateCatalogCache();
    expect(await getCachedCatalogProducts()).toBeNull();
  });
});
