import { describe, it, expect } from "vitest";
import { computeRentalQuote } from "./rentalQuote.js";
import { PriceTable, Promotion } from "./pricing.js";

const sampleTable: PriceTable = {
  terms: [36, 60],
  careTypes: [
    { type: "visit", cycleMonths: 4, label: "방문관리" },
    { type: "self", cycleMonths: 6, label: "셀프관리" },
  ],
  cells: {
    "general:36:visit": { monthlyFee: 30000 },
    "general:36:self": { monthlyFee: 25000 },
    "general:60:visit": { monthlyFee: 20000 },
    "general:60:self": { monthlyFee: 15000 },
  },
  autoDebitIncluded: true,
  version: 1,
};

describe("shared/rentalQuote: firstPurchaseDiscount & bundleDiscount 프로모션 테스트", () => {
  it("1. firstPurchaseDiscount 프로모션 적용: 지정 개월 동안 월 할인액 차감", () => {
    const promo: Promotion = {
      id: "promo-first-1",
      label: "첫구매 5000원 할인 (3개월)",
      kind: "firstPurchaseDiscount",
      amount: 5000,
      months: 3,
      terms: [36, 60],
      channels: ["general"],
      from: "2026-01-01",
      to: "2026-12-31",
    };

    const quote = computeRentalQuote({
      priceTable: sampleTable,
      term: 36,
      careType: "visit",
      promotions: [promo],
      signedAt: "2026-06-01",
      isFirstPurchase: true,
    });

    expect(quote).not.toBeNull();
    expect(quote?.monthlyFee).toBe(30000);
    expect(quote?.totalPayable).toBe(3 * 25000 + 33 * 30000 + 100000);
  });

  it("2. firstPurchaseDiscount: isFirstPurchase가 false인 경우 할인 미적용", () => {
    const promo: Promotion = {
      id: "promo-first-2",
      label: "첫구매 할인",
      kind: "firstPurchaseDiscount",
      amount: 5000,
      months: 6,
      terms: [36],
      channels: ["general"],
      from: "2026-01-01",
      to: "2026-12-31",
    };

    const quote = computeRentalQuote({
      priceTable: sampleTable,
      term: 36,
      careType: "visit",
      promotions: [promo],
      signedAt: "2026-06-01",
      isFirstPurchase: false,
    });

    expect(quote).not.toBeNull();
    expect(quote?.totalPayable).toBe(36 * 30000 + 100000);
  });

  it("3. bundleDiscount 프로모션: 기존 결합할인과 택1하여 더 큰 할인 적용 (중복 불가)", () => {
    const promo: Promotion = {
      id: "promo-bundle-1",
      label: "묶음 10% 할인",
      kind: "bundleDiscount",
      percent: 10,
      minQuantity: 2,
      terms: [36],
      channels: ["general"],
      from: "2026-01-01",
      to: "2026-12-31",
    };

    const quote = computeRentalQuote({
      priceTable: sampleTable,
      term: 36,
      careType: "visit",
      promotions: [promo],
      signedAt: "2026-06-01",
      bundleCount: 2,
    });

    expect(quote).not.toBeNull();
    expect(quote?.bundleRule).toBe("bundle");
    expect(quote?.bundleDiscount).toBe(3000);
    expect(quote?.monthlyAfterCard).toBe(27000);
  });

  it("4. bundleDiscount: minQuantity 미달 시 프로모션 묶음할인 미적용", () => {
    const promo: Promotion = {
      id: "promo-bundle-2",
      label: "3대 이상 묶음 할인 5000원",
      kind: "bundleDiscount",
      amount: 5000,
      minQuantity: 3,
      terms: [36],
      channels: ["general"],
      from: "2026-01-01",
      to: "2026-12-31",
    };

    const quote = computeRentalQuote({
      priceTable: sampleTable,
      term: 36,
      careType: "visit",
      promotions: [promo],
      signedAt: "2026-06-01",
      bundleCount: 1,
    });

    expect(quote).not.toBeNull();
    expect(quote?.bundleDiscount).toBe(0);
    expect(quote?.monthlyAfterCard).toBe(30000);
  });

  it("5. installWaived: 설치비 면제 프로모션 적용 시 등록비(registrationFee)는 그대로 유지된다", () => {
    const promo: Promotion = {
      id: "promo-install-1",
      label: "설치비 면제",
      kind: "installWaived",
      terms: [36],
      channels: ["general"],
      from: "2026-01-01",
      to: "2026-12-31",
    };

    const quote = computeRentalQuote({
      priceTable: sampleTable,
      term: 36,
      careType: "visit",
      promotions: [promo],
      signedAt: "2026-06-01",
    });

    expect(quote).not.toBeNull();
    expect(quote?.registrationFee).toBe(100000);
    expect(quote?.totalPayable).toBe(36 * 30000 + 100000);
  });
});
