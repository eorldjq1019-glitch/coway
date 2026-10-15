import { describe, it, expect, beforeEach } from "vitest";
import {
  addLine,
  getCartLines,
  removeLine,
  clearCart,
  computeStoreCart,
  CART_STORAGE_KEY,
  CART_EXPIRY_MS,
  StoreCartLine,
} from "./storeCart";
import { PriceTable, DEFAULT_PRICING_RULES } from "@shared/pricing";

describe("storeCart", () => {
  let mockStorage: Record<string, string> = {};

  beforeEach(() => {
    mockStorage = {};
    const fakeLocalStorage = {
      getItem: (key: string) => mockStorage[key] ?? null,
      setItem: (key: string, val: string) => {
        mockStorage[key] = String(val);
      },
      removeItem: (key: string) => {
        delete mockStorage[key];
      },
      clear: () => {
        mockStorage = {};
      },
    };
    Object.defineProperty(global, "window", {
      value: { localStorage: fakeLocalStorage },
      writable: true,
      configurable: true,
    });
  });

  it("중복 추가 방지: 동일 조건(productId, variantId, term, careType) 존재 시 미추가", () => {
    const res1 = addLine({ productId: "prod-1", term: 60, careType: "visit" });
    expect(res1.added).toBe(true);

    const res2 = addLine({ productId: "prod-1", term: 60, careType: "visit" });
    expect(res2.added).toBe(false);

    expect(getCartLines()).toHaveLength(1);

    // 약정이나 관리방식이 다르면 추가 성공
    const res3 = addLine({ productId: "prod-1", term: 36, careType: "visit" });
    expect(res3.added).toBe(true);
    expect(getCartLines()).toHaveLength(2);
  });

  it("7일 만료 항목 자동 정리", () => {
    const now = Date.now();
    const expiredLine: StoreCartLine = {
      productId: "prod-old",
      term: 60,
      careType: "visit",
      addedAt: now - (CART_EXPIRY_MS + 1000),
    };
    const activeLine: StoreCartLine = {
      productId: "prod-new",
      term: 60,
      careType: "visit",
      addedAt: now - 1000,
    };

    mockStorage[CART_STORAGE_KEY] = JSON.stringify([expiredLine, activeLine]);

    const lines = getCartLines();
    expect(lines).toHaveLength(1);
    expect(lines[0].productId).toBe("prod-new");

    // 저장소도 동기화되어 만료 항목이 지워졌는지 확인
    const saved = JSON.parse(mockStorage[CART_STORAGE_KEY]);
    expect(saved).toHaveLength(1);
  });

  it("항목 삭제 및 장바구니 비우기", () => {
    addLine({ productId: "p1", term: 60, careType: "visit" });
    addLine({ productId: "p2", term: 60, careType: "visit" });
    expect(getCartLines()).toHaveLength(2);

    removeLine({ productId: "p1", term: 60, careType: "visit" });
    expect(getCartLines()).toHaveLength(1);
    expect(getCartLines()[0].productId).toBe("p2");

    clearCart();
    expect(getCartLines()).toHaveLength(0);
  });

  it("computeStoreCart: null 줄 분리 및 bundleCount(결합 할인) 반영", () => {
    const tableA: PriceTable = {
      terms: [60],
      careTypes: [{ type: "visit", cycleMonths: 4, label: "방문" }],
      cells: { "general:60:visit": { monthlyFee: 30000 } },
      autoDebitIncluded: false,
      version: 1,
    };
    const tableB: PriceTable = {
      terms: [60],
      careTypes: [{ type: "visit", cycleMonths: 4, label: "방문" }],
      cells: { "general:60:visit": { monthlyFee: 20000 } },
      autoDebitIncluded: false,
      version: 1,
    };

    const lines: StoreCartLine[] = [
      { productId: "p-a", term: 60, careType: "visit", addedAt: Date.now() },
      { productId: "p-b", term: 60, careType: "visit", addedAt: Date.now() },
      { productId: "p-none", term: 60, careType: "visit", addedAt: Date.now() },
    ];

    const products = {
      "p-a": { priceTable: tableA },
      "p-b": { priceTable: tableB },
      "p-none": { priceTable: null },
    };

    // 2개 제품 계산 가능하므로 bundleCount = 2 (DEFAULT_PRICING_RULES bundle.newRate = 5% 할인 적용)
    const result = computeStoreCart(lines, products, DEFAULT_PRICING_RULES);

    expect(result.lines).toHaveLength(3);
    expect(result.unknownCount).toBe(1); // p-none 은 null

    const pALine = result.lines.find((l) => l.productId === "p-a");
    const pBLine = result.lines.find((l) => l.productId === "p-b");
    const pNoneLine = result.lines.find((l) => l.productId === "p-none");

    expect(pNoneLine?.monthly).toBeNull();

    // 5% 결합할인 적용: 30000 * 0.95 = 28500, 20000 * 0.95 = 19000
    expect(pALine?.monthly).toBe(28500);
    expect(pBLine?.monthly).toBe(19000);
    expect(result.knownTotal).toBe(28500 + 19000);
  });
});
