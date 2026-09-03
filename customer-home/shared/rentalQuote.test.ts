import { describe, it, expect } from "vitest";
import { computeRentalQuote, minMonthlyFee } from "./rentalQuote.js";
import { PriceTable, Promotion, DEFAULT_PRICING_RULES } from "./pricing.js";

const iconPurifier3Table: PriceTable = {
  terms: [36, 60, 72, 84],
  careTypes: [
    { type: "visit", cycleMonths: 4, label: "방문관리" },
    { type: "self", cycleMonths: 6, label: "셀프관리" },
  ],
  cells: {
    "general:36:visit": { monthlyFee: 31900 },
    "general:36:self": { monthlyFee: 27900 },
    "general:60:visit": { monthlyFee: 26900 },
    "general:60:self": { monthlyFee: 22900 },
    "general:72:visit": { monthlyFee: 23900 },
    "general:72:self": { monthlyFee: 19900 },
    "general:84:visit": { monthlyFee: 18450 },
    "general:84:self": { monthlyFee: 14450 },
  },
  autoDebitIncluded: true,
  version: 1,
};

describe("shared/rentalQuote: computeRentalQuote 단위 테스트", () => {
  it("1. 7년 셀프 14,450원 + 신한 30만 실적(13,000원 할인) -> 1,450원", () => {
    const quote = computeRentalQuote({
      priceTable: iconPurifier3Table,
      term: 84,
      careType: "self",
      cardIssuer: "신한",
      cardTier: 300000,
    });
    expect(quote).not.toBeNull();
    expect(quote?.monthlyFee).toBe(14450);
    expect(quote?.cardDiscount).toBe(13000);
    expect(quote?.monthlyAfterCard).toBe(1450);
  });

  it("2. 150만 구간(30,000원 할인) -> 0원 (음수 하한 방어)", () => {
    const quote = computeRentalQuote({
      priceTable: iconPurifier3Table,
      term: 84,
      careType: "self",
      cardIssuer: "신한",
      cardTier: 1500000,
    });
    expect(quote?.monthlyAfterCard).toBe(0);
  });

  it("3. 3년(36개월) 약정 소유권 이전은 60개월", () => {
    const quote = computeRentalQuote({
      priceTable: iconPurifier3Table,
      term: 36,
      careType: "visit",
    });
    expect(quote?.ownershipTransferMonth).toBe(60);
  });

  it("4. 위약금 정수기군 10% 산식 검증", () => {
    const quote = computeRentalQuote({
      priceTable: iconPurifier3Table,
      term: 60,
      careType: "self",
    });
    // 60개월 중 10개월 사용 후 해지 -> 잔여 50개월 * 22,900 = 1,145,000 * 10% = 114,500
    const penalty = quote?.penaltyAt(10);
    expect(penalty).toBe(114500);
    expect(quote?.penaltyAt(60)).toBe(0);
  });

  it("5. 셀 부재 시 null 반환 (선택 불가)", () => {
    const quote = computeRentalQuote({
      priceTable: iconPurifier3Table,
      term: 108,
      careType: "visit",
    });
    expect(quote).toBeNull();
  });

  it("6. 반값 N개월 프로모션 총납부액 반영 및 만료 프로모션 무시", () => {
    const validPromo: Promotion = {
      id: "p1",
      label: "6개월 반값",
      kind: "halfPriceMonths",
      months: 6,
      terms: [60],
      channels: ["general"],
      from: "2026-01-01",
      to: "2026-12-31",
    };
    const expiredPromo: Promotion = {
      id: "p2",
      label: "과거 프로모션",
      kind: "halfPriceMonths",
      months: 12,
      terms: [60],
      channels: ["general"],
      from: "2025-01-01",
      to: "2025-12-31",
    };

    const quote = computeRentalQuote({
      priceTable: iconPurifier3Table,
      term: 60,
      careType: "self",
      promotions: [validPromo, expiredPromo],
      signedAt: "2026-09-03",
    });
    expect(quote).not.toBeNull();
    // 60개월 * 22,900 = 1,374,000에서 6개월간 11,450 할인(-68,700) + 등록비 100,000 = 1,405,300
    expect(quote?.totalPayable).toBe(1405300);
  });

  it("7. 특판 셀 부재 시 일반가 자동 대체 (channelUsed: general)", () => {
    const quote = computeRentalQuote({
      priceTable: iconPurifier3Table,
      channel: "special",
      term: 84,
      careType: "self",
    });
    expect(quote).not.toBeNull();
    expect(quote?.channelUsed).toBe("general");
    expect(quote?.monthlyFee).toBe(14450);
  });

  it("8. 결합 2대 5% vs 동시구매 10%+등록비 면제 택일", () => {
    const bundleQuote = computeRentalQuote({
      priceTable: iconPurifier3Table,
      term: 60,
      careType: "self",
      bundleCount: 2,
    });
    expect(bundleQuote?.bundleRule).toBe("bundle");
    expect(bundleQuote?.bundleDiscount).toBe(Math.floor((22900 * 5) / 100));
    expect(bundleQuote?.registrationFee).toBe(100000);

    const simulQuote = computeRentalQuote({
      priceTable: iconPurifier3Table,
      term: 60,
      careType: "self",
      simultaneous: true,
      bundleCount: 2,
    });
    expect(simulQuote?.bundleRule).toBe("simultaneous");
    expect(simulQuote?.bundleDiscount).toBe(Math.floor((22900 * 10) / 100));
    expect(simulQuote?.registrationFee).toBe(0);
  });

  it("9. manualDiscount 반영 검증", () => {
    const quote = computeRentalQuote({
      priceTable: iconPurifier3Table,
      term: 84,
      careType: "self",
      manualDiscount: {
        kind: "tradeIn",
        monthlyAmount: 3000,
        months: 84,
        note: "타사 정수기 보상",
      },
    });
    expect(quote?.monthlyAfterCard).toBe(14450 - 3000);
  });

  it("10. minMonthlyFee 정상 산출", () => {
    const minFee = minMonthlyFee(iconPurifier3Table, "general");
    expect(minFee).toBe(14450);
  });

  it("11. M28: 카드사별 값이 서로 다르다 (최소 3개 카드의 30만 구간 할인이 상이)", () => {
    const shinhan = DEFAULT_PRICING_RULES.cards.find((c) => c.issuer === "신한");
    const hyundai = DEFAULT_PRICING_RULES.cards.find((c) => c.issuer === "현대");
    const samsung = DEFAULT_PRICING_RULES.cards.find((c) => c.issuer === "삼성");
    const woori = DEFAULT_PRICING_RULES.cards.find((c) => c.issuer === "우리");

    const get30kDiscount = (card: any) => card?.tiers.find((t: any) => t.minSpend === 300000)?.discount;
    const dShinhan = get30kDiscount(shinhan);
    const dHyundai = get30kDiscount(hyundai);
    const dSamsung = get30kDiscount(samsung);
    const dWoori = get30kDiscount(woori);

    expect(dShinhan).toBe(13000);
    expect(dHyundai).toBe(15000);
    expect(dSamsung).toBe(7000);
    expect(dWoori).toBe(10000);
    expect(new Set([dShinhan, dHyundai, dSamsung, dWoori]).size).toBeGreaterThanOrEqual(3);
    expect(DEFAULT_PRICING_RULES.cards.some((c) => c.annualFee === null)).toBe(true);
  });
});
