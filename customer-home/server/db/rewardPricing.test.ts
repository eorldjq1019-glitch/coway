import { describe, it, expect } from "vitest";
import {
  unitPriceFor,
  validateContractItemsInput,
  calculateProductCategorySnapshot,
} from "./rewardPricing.js";

describe("rewardPricing (순수 함수 검증)", () => {
  const mockCommission = {
    byCategory: {
      "정수기": 50000,
      "전기레인지": 260000,
      "원바디": 180000,
    },
    perUnitKrw: 30000,
  };

  it("1. 별칭 매핑: '인덕션' -> '전기레인지', '원바디 매트리스' -> '원바디'", () => {
    expect(unitPriceFor("인덕션", mockCommission)).toBe(260000);
    expect(unitPriceFor("전기레인지", mockCommission)).toBe(260000);
    expect(unitPriceFor("원바디 매트리스", mockCommission)).toBe(180000);
    expect(unitPriceFor("원바디", mockCommission)).toBe(180000);
  });

  it("2. byCategory -> perUnitKrw fallback 우선순위", () => {
    expect(unitPriceFor("정수기", mockCommission)).toBe(50000);
    // 카테고리가 byCategory에 없으면 perUnitKrw로 fallback
    expect(unitPriceFor("공기청정기", mockCommission)).toBe(30000);
  });

  it("3. 단가 설정 없음(byCategory도 없고 perUnitKrw도 없음) -> null 반환", () => {
    expect(unitPriceFor("공기청정기", { byCategory: {} })).toBeNull();
    expect(unitPriceFor("정수기", null)).toBeNull();
  });

  it("4. calculateProductCategorySnapshot: 단가 없음 거부 시 상품명 포함 에러 발생", () => {
    const productsMap = new Map([
      ["p-no-price", { id: "p-no-price", name: "안마의자 V1", category: "안마의자" }],
    ]);
    expect(() =>
      calculateProductCategorySnapshot({
        policyVersion: 1,
        quoteRevision: 1,
        approvedBy: "actor-1",
        approvedAt: "2026-10-21T00:00:00.000Z",
        contractItems: [{ productId: "p-no-price", qty: 1 }],
        productsMap,
        commission: { byCategory: {} },
      })
    ).toThrow("단가 설정이 없습니다: 안마의자 V1");
  });

  it("5. calculateProductCategorySnapshot: 상품 카테고리 없음 거부", () => {
    const productsMap = new Map([
      ["p-no-cat", { id: "p-no-cat", name: "알수없는제품", category: "" }],
    ]);
    expect(() =>
      calculateProductCategorySnapshot({
        policyVersion: 1,
        quoteRevision: 1,
        approvedBy: "actor-1",
        approvedAt: "2026-10-21T00:00:00.000Z",
        contractItems: [{ productId: "p-no-cat", qty: 1 }],
        productsMap,
        commission: mockCommission,
      })
    ).toThrow("상품 카테고리가 없습니다: 알수없는제품");
  });

  it("6. 중복 합산: 같은 productId가 여러 건이면 수량 합산", () => {
    const validated = validateContractItemsInput([
      { productId: "p-water", qty: 2 },
      { productId: "p-air", qty: 1 },
      { productId: "p-water", qty: 3 },
    ]);
    expect(validated).toEqual([
      { productId: "p-water", qty: 5 },
      { productId: "p-air", qty: 1 },
    ]);
  });

  it("7. qty 0 / 음수 / 21 거부: 수량 범위 1~20 검증", () => {
    expect(() => validateContractItemsInput([{ productId: "p1", qty: 0 }])).toThrow("수량은 1~20 사이의 정수여야 합니다");
    expect(() => validateContractItemsInput([{ productId: "p1", qty: -1 }])).toThrow("수량은 1~20 사이의 정수여야 합니다");
    expect(() => validateContractItemsInput([{ productId: "p1", qty: 21 }])).toThrow("수량은 1~20 사이의 정수여야 합니다");
    expect(() => validateContractItemsInput([{ productId: "p1", qty: 1.5 }])).toThrow("수량은 1~20 사이의 정수여야 합니다");
  });

  it("8. 중복 합산 후 20개 초과 시 거부", () => {
    expect(() =>
      validateContractItemsInput([
        { productId: "p1", qty: 15 },
        { productId: "p1", qty: 6 },
      ])
    ).toThrow("동일 상품의 총 수량은 20개를 초과할 수 없습니다");
  });

  it("9. 20개 품목 초과 시 거부", () => {
    const list = Array.from({ length: 21 }, (_, i) => ({ productId: `prod-${i}`, qty: 1 }));
    expect(() => validateContractItemsInput(list)).toThrow("계약 품목은 최대 20개까지 가능합니다");
  });

  it("10. 정상 스냅샷 및 총액 계산 검증", () => {
    const productsMap = new Map([
      ["p1", { id: "p1", name: "아이콘 정수기", category: "정수기" }],
      ["p2", { id: "p2", name: "노블 인덕션", category: "인덕션" }],
    ]);
    const snapshot = calculateProductCategorySnapshot({
      policyVersion: 2,
      quoteRevision: 5,
      approvedBy: "mgr-1",
      approvedAt: "2026-10-21T03:00:00.000Z",
      contractItems: [
        { productId: "p1", qty: 2 },
        { productId: "p2", qty: 1 },
      ],
      productsMap,
      commission: mockCommission,
    });

    expect(snapshot.mode).toBe("product_category");
    expect(snapshot.policyVersion).toBe(2);
    expect(snapshot.quoteRevision).toBe(5);
    expect(snapshot.approvedBy).toBe("mgr-1");
    // 50,000 * 2 + 260,000 * 1 = 360,000
    expect(snapshot.amount).toBe(360000);
    expect(snapshot.items).toHaveLength(2);
    expect(snapshot.items[0]).toEqual({
      productId: "p1",
      name: "아이콘 정수기",
      category: "정수기",
      unitPrice: 50000,
      qty: 2,
    });
    expect(snapshot.items[1]).toEqual({
      productId: "p2",
      name: "노블 인덕션",
      category: "인덕션",
      unitPrice: 260000,
      qty: 1,
    });
  });
});
