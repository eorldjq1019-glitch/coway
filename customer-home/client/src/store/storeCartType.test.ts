import { describe, it, expect, beforeEach } from "vitest";
import {
  linePriceTable,
  computeStoreCart,
  addLine,
  getCartLines,
  clearCart,
  StoreCartLine,
} from "./storeCart";
import type { PriceTable } from "@shared/pricing";

function makeDummyPt(monthlyFee: number): PriceTable {
  return {
    version: 1,
    cells: {
      "general:60:visit": {
        monthlyFee,
        prepaidDiscount: 0,
        registrationFee: 0,
      },
    },
  };
}

describe("storeCartType", () => {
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
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: fakeLocalStorage },
      writable: true,
      configurable: true,
    });
  });

  describe("linePriceTable 4경우", () => {
    const defaultPt = makeDummyPt(30000);
    const type0Pt = makeDummyPt(25000);
    const type1Pt = makeDummyPt(35000);
    const prod = {
      priceTable: defaultPt,
      typeOptions: [{ priceTable: type0Pt }, { priceTable: type1Pt }],
    };

    it("1) 타입 있음: typeIndex에 해당하는 typeOptions의 priceTable 반환", () => {
      expect(linePriceTable({ typeIndex: 0 }, prod)).toBe(type0Pt);
      expect(linePriceTable({ typeIndex: 1 }, prod)).toBe(type1Pt);
    });

    it("2) typeIndex 범위 밖: 기본 priceTable 반환", () => {
      expect(linePriceTable({ typeIndex: 5 }, prod)).toBe(defaultPt);
      expect(linePriceTable({ typeIndex: -1 }, prod)).toBe(defaultPt);
    });

    it("3) typeOptions 없음: 기본 priceTable 반환", () => {
      const prodNoTypes = { priceTable: defaultPt, typeOptions: null };
      expect(linePriceTable({ typeIndex: 0 }, prodNoTypes)).toBe(defaultPt);
    });

    it("4) typeIndex 없음: 기본 priceTable 반환", () => {
      expect(linePriceTable({}, prod)).toBe(defaultPt);
      expect(linePriceTable({ typeIndex: undefined }, prod)).toBe(defaultPt);
      expect(linePriceTable({ typeIndex: null }, prod)).toBe(defaultPt);
    });
  });

  describe("computeStoreCart: 같은 제품 두 줄(타입 0, 1)이 각자 다른 월 금액 계산", () => {
    it("각 줄의 typeIndex 가격표로 computeRentalQuote 월 금액 산출", () => {
      const prodId = "chp-01";
      const pt0 = makeDummyPt(20000);
      const pt1 = makeDummyPt(40000);
      const productsById = {
        [prodId]: {
          priceTable: makeDummyPt(30000),
          typeOptions: [{ priceTable: pt0 }, { priceTable: pt1 }],
        },
      };

      const lines: StoreCartLine[] = [
        {
          productId: prodId,
          typeIndex: 0,
          typeLabel: "냉정수기",
          term: 60,
          careType: "visit",
          addedAt: Date.now(),
        },
        {
          productId: prodId,
          typeIndex: 1,
          typeLabel: "냉온정수기",
          term: 60,
          careType: "visit",
          addedAt: Date.now(),
        },
      ];

      const result = computeStoreCart(lines, productsById, null);
      expect(result.lines).toHaveLength(2);
      // bundleCount = 2 (기본 5% 결합 할인: 20000 * 0.95 = 19000, 40000 * 0.95 = 38000)
      expect(result.lines[0].monthly).toBe(19000);
      expect(result.lines[1].monthly).toBe(38000);
      expect(result.knownTotal).toBe(57000);
      expect(result.unknownCount).toBe(0);
    });
  });

  describe("isSameLine: 타입 다른 두 줄을 다르게 봄", () => {
    it("addLine 시 동일 제품이라도 typeIndex가 다르면 둘 다 추가됨", () => {
      clearCart();
      const res1 = addLine({
        productId: "p1",
        term: 60,
        careType: "visit",
        typeIndex: 0,
        typeLabel: "냉정",
      });
      const res2 = addLine({
        productId: "p1",
        term: 60,
        careType: "visit",
        typeIndex: 1,
        typeLabel: "냉온정",
      });

      expect(res1.added).toBe(true);
      expect(res2.added).toBe(true);
      expect(getCartLines()).toHaveLength(2);

      // 동일 타입 중복 추가 시 거절
      const res3 = addLine({
        productId: "p1",
        term: 60,
        careType: "visit",
        typeIndex: 0,
        typeLabel: "냉정",
      });
      expect(res3.added).toBe(false);
      expect(getCartLines()).toHaveLength(2);
    });
  });

  describe("getCartLines: 유효하지 않은 typeIndex와 typeLabel 정리", () => {
    it("typeIndex -1 및 41자 초과 typeLabel을 지우고 줄은 정상 유지", () => {
      const longLabel = "a".repeat(41);
      const testLines = [
        {
          productId: "p-invalid",
          term: 60,
          careType: "visit",
          addedAt: Date.now(),
          typeIndex: -1,
          typeLabel: longLabel,
        },
        {
          productId: "p-valid",
          term: 60,
          careType: "visit",
          addedAt: Date.now(),
          typeIndex: 2,
          typeLabel: "정상라벨",
        },
      ];

      mockStorage["store_cart_v1"] = JSON.stringify(testLines);

      const lines = getCartLines();
      expect(lines).toHaveLength(2);

      expect(lines[0].productId).toBe("p-invalid");
      expect(lines[0].typeIndex).toBeUndefined();
      expect(lines[0].typeLabel).toBeUndefined();

      expect(lines[1].productId).toBe("p-valid");
      expect(lines[1].typeIndex).toBe(2);
      expect(lines[1].typeLabel).toBe("정상라벨");
    });
  });
});
