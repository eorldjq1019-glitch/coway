import { describe, it, expect } from "vitest";
import { productPricingWarnings } from "./productPricingWarnings";
import type { PriceTable, Variant, Promotion } from "../../../shared/pricing";

describe("client/src/lib/productPricingWarnings 단위 테스트", () => {
  it("1. DEFAULT_VARIANT_DISCONTINUED: 단종 색상이 기본 색상이면 경고", () => {
    const variants: Variant[] = [
      { id: "v1", colorName: "그레이", productImage: "g.jpg", isDefault: true, status: "discontinued" },
    ];
    const warnings = productPricingWarnings({ variants });
    expect(warnings.some((w) => w.code === "DEFAULT_VARIANT_DISCONTINUED")).toBe(true);
  });

  it("2. NO_DEFAULT_SCENE_IMAGE: 기본 색상에 쇼룸 이미지가 없으면 경고", () => {
    const variants: Variant[] = [
      { id: "v1", colorName: "화이트", productImage: "w.jpg", isDefault: true, status: "active" },
    ];
    const warnings = productPricingWarnings({ variants, sceneImages: {} });
    expect(warnings.some((w) => w.code === "NO_DEFAULT_SCENE_IMAGE")).toBe(true);
  });

  it("3. EMPTY_CELL: 가격표에 약정/관리방식 빈 셀이 있으면 경고", () => {
    const priceTable: PriceTable = {
      terms: [36, 60],
      careTypes: [{ type: "self", cycleMonths: 6, label: "셀프" }],
      cells: {
        "general:36:self": { monthlyFee: 20000 },
        // 60개월 셀 누락
      },
      autoDebitIncluded: true,
      version: 1,
    };
    const warnings = productPricingWarnings({ priceTable });
    expect(warnings.some((w) => w.code === "EMPTY_CELL")).toBe(true);
  });

  it("4. CARD_DISCOUNT_EXCEEDS_FEE: 월 렌탈료가 카드 할인액 이하면 0원 표시 경고", () => {
    const priceTable: PriceTable = {
      terms: [84],
      careTypes: [{ type: "self", cycleMonths: 6, label: "셀프" }],
      cells: {
        "general:84:self": { monthlyFee: 12000 },
      },
      autoDebitIncluded: true,
      version: 1,
    };
    const pricingRules: any = {
      cards: [{ id: "c1", name: "카드", tiers: [{ spendMin: 300000, discount: 14000 }] }],
    };
    const warnings = productPricingWarnings({ priceTable, pricingRules });
    expect(warnings.some((w) => w.code === "CARD_DISCOUNT_EXCEEDS_FEE")).toBe(true);
  });

  it("5. PROMOTION_OVERLAP_OR_EXPIRED: 만료된 프로모션이 있으면 경고", () => {
    const promotions: Promotion[] = [
      {
        id: "p1",
        label: "지난 이벤트",
        kind: "flatDiscountMonths",
        terms: [36, 60],
        channels: ["general"],
        amount: 2000,
        from: "2020-01-01",
        to: "2020-12-31",
      },
    ];
    const warnings = productPricingWarnings({ promotions });
    expect(warnings.some((w) => w.code === "PROMOTION_OVERLAP_OR_EXPIRED")).toBe(true);
  });

  it("6. 정상 데이터 시 경고 없음", () => {
    const variants: Variant[] = [
      { id: "v1", colorName: "화이트", productImage: "w.jpg", isDefault: true, status: "active" },
    ];
    const sceneImages = {
      v1: { studio: "s.jpg" },
    };
    const priceTable: PriceTable = {
      terms: [36],
      careTypes: [{ type: "self", cycleMonths: 6, label: "셀프" }],
      cells: { "general:36:self": { monthlyFee: 25000 } },
      autoDebitIncluded: true,
      version: 1,
    };
    const warnings = productPricingWarnings({ variants, sceneImages, priceTable });
    expect(warnings).toEqual([]);
  });
});
