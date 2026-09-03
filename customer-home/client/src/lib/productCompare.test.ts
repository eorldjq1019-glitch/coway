import { describe, expect, it, beforeEach } from "vitest";
import {
  addCompareProduct,
  getCompareProducts,
  removeCompareProduct,
  clearCompareProducts,
} from "./productCompare";

// Mock sessionStorage
const memoryStore = new Map<string, string>();
const mockSessionStorage = {
  getItem: (key: string) => memoryStore.get(key) ?? null,
  setItem: (key: string, val: string) => memoryStore.set(key, val),
  removeItem: (key: string) => memoryStore.delete(key),
  clear: () => memoryStore.clear(),
};

Object.defineProperty(globalThis, "sessionStorage", {
  value: mockSessionStorage,
  writable: true,
});

describe("M20: 제품 비교표 로직 검증 (productCompare.test.ts)", () => {
  beforeEach(() => {
    clearCompareProducts();
  });

  it("1. 카테고리 불일치 거부: 다른 카테고리의 제품 추가 시 category_mismatch 반환", () => {
    const p1 = { id: "p1", name: "아이콘 정수기", category: "water" };
    const p2 = { id: "p2", name: "노블 공기청정기", category: "air" };

    const res1 = addCompareProduct(p1);
    expect(res1.success).toBe(true);

    const res2 = addCompareProduct(p2);
    expect(res2.success).toBe(false);
    expect(res2.reason).toBe("category_mismatch");
    expect(getCompareProducts()).toHaveLength(1);
  });

  it("2. 3개 상한 거부: 동일 카테고리라도 최대 3개를 초과하면 max_limit 반환", () => {
    const p1 = { id: "p1", name: "정수기 1", category: "water" };
    const p2 = { id: "p2", name: "정수기 2", category: "water" };
    const p3 = { id: "p3", name: "정수기 3", category: "water" };
    const p4 = { id: "p4", name: "정수기 4", category: "water" };

    expect(addCompareProduct(p1).success).toBe(true);
    expect(addCompareProduct(p2).success).toBe(true);
    expect(addCompareProduct(p3).success).toBe(true);

    const res4 = addCompareProduct(p4);
    expect(res4.success).toBe(false);
    expect(res4.reason).toBe("max_limit");
    expect(getCompareProducts()).toHaveLength(3);
  });

  it("3. 중복 추가 거부 및 개별 삭제가 정상 작동한다", () => {
    const p1 = { id: "p1", name: "정수기 1", category: "water" };
    expect(addCompareProduct(p1).success).toBe(true);

    const dup = addCompareProduct(p1);
    expect(dup.success).toBe(false);
    expect(dup.reason).toBe("already_added");

    removeCompareProduct("p1");
    expect(getCompareProducts()).toHaveLength(0);
  });
});
