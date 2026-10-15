import { describe, it, expect } from "vitest";
import {
  storeMinMonthly,
  storeCardBest,
  availableTerms,
  availableCareTypes,
  promotionBadges,
  quoteFor,
} from "./storePrice";
import { PriceTable, Promotion, GlobalPricingRules, DEFAULT_PRICING_RULES } from "@shared/pricing";

describe("storePrice", () => {
  const dummyPriceTable: PriceTable = {
    terms: [36, 60],
    careTypes: [
      { type: "visit", cycleMonths: 4, label: "방문" },
      { type: "self", cycleMonths: 4, label: "자가" },
    ],
    cells: {
      "general:36:visit": { monthlyFee: 35000 },
      "general:36:self": { monthlyFee: 31000 },
      "general:60:visit": { monthlyFee: 29000 },
      "general:60:self": { monthlyFee: 25000 },
    },
    autoDebitIncluded: false,
    version: 1,
  };

  it("셀 없음 또는 유효하지 않은 가격 테이블은 null 반환", () => {
    expect(storeMinMonthly(null)).toBeNull();
    expect(storeMinMonthly({} as any)).toBeNull();
    expect(storeMinMonthly({ cells: {} } as any)).toBeNull();
  });

  it("0원 셀은 무시되고 양수 최저가만 반환", () => {
    const tableWithZero: PriceTable = {
      ...dummyPriceTable,
      cells: {
        "general:36:visit": { monthlyFee: 0 },
        "general:60:self": { monthlyFee: 25000 },
      },
    };
    expect(storeMinMonthly(tableWithZero)).toBe(25000);

    const allZero: PriceTable = {
      ...dummyPriceTable,
      cells: { "general:36:visit": { monthlyFee: 0 } },
    };
    expect(storeMinMonthly(allZero)).toBeNull();
  });

  it("special 셀 없으면 general 셀로 대체하여 계산", () => {
    expect(storeMinMonthly(dummyPriceTable, "special")).toBe(25000);

    const tableWithSpecial: PriceTable = {
      ...dummyPriceTable,
      cells: {
        ...dummyPriceTable.cells,
        "special:60:self": { monthlyFee: 22000 },
      },
    };
    expect(storeMinMonthly(tableWithSpecial, "special")).toBe(22000);
    expect(storeMinMonthly(tableWithSpecial, "general")).toBe(25000);
  });

  it("availableTerms 및 availableCareTypes 추출 및 정렬", () => {
    expect(availableTerms(dummyPriceTable)).toEqual([36, 60]);
    expect(availableCareTypes(dummyPriceTable)).toEqual(["visit", "self"]);
    expect(availableCareTypes(dummyPriceTable, 60)).toEqual(["visit", "self"]);
  });

  it("self 전용 제품도 카드 적용가 계산됨 (방문 없으면 자가 선택)", () => {
    const selfOnlyTable: PriceTable = {
      ...dummyPriceTable,
      terms: [60],
      cells: {
        "general:60:self": { monthlyFee: 30000 },
      },
    };
    const rules: GlobalPricingRules = {
      ...DEFAULT_PRICING_RULES,
      cards: [
        {
          issuer: "현대",
          annualFee: 30000,
          tiers: [{ minSpend: 300000, discount: 15000 }],
        },
      ],
    };
    const best = storeCardBest({ priceTable: selfOnlyTable }, rules);
    expect(best).not.toBeNull();
    expect(best?.careType).toBe("self");
    expect(best?.term).toBe(60);
    expect(best?.monthlyAfterCard).toBe(15000);
  });

  it("만료일 지난 제휴카드는 제외", () => {
    const rules: GlobalPricingRules = {
      ...DEFAULT_PRICING_RULES,
      cards: [
        {
          issuer: "과거카드",
          annualFee: 10000,
          tiers: [{ minSpend: 300000, discount: 20000 }],
          validUntil: "2020-01-01",
        },
        {
          issuer: "유효카드",
          annualFee: 10000,
          tiers: [{ minSpend: 300000, discount: 10000 }],
          validUntil: "2030-12-31",
        },
      ],
    };
    const best = storeCardBest({ priceTable: dummyPriceTable }, rules, "2026-10-15");
    expect(best?.issuer).toBe("유효카드");
    expect(best?.monthlyAfterCard).toBe(19000); // 29000 - 10000
  });

  it("promotionBadges: 기간 밖, 약정 불일치, 채널 불일치 각각 제외", () => {
    const promotions: Promotion[] = [
      {
        id: "p1",
        label: "60개월 전용 프로모션",
        kind: "halfPriceMonths",
        months: 6,
        terms: [60],
        channels: ["general"],
        from: "2026-10-01",
        to: "2026-10-31",
      },
      {
        id: "p2",
        label: "만료된 프로모션",
        kind: "flatDiscountMonths",
        amount: 5000,
        terms: [60],
        channels: ["general"],
        from: "2026-01-01",
        to: "2026-01-31",
      },
      {
        id: "p3",
        label: "특판 전용 프로모션",
        kind: "registrationWaived",
        terms: [60],
        channels: ["special"],
        from: "2026-10-01",
        to: "2026-10-31",
      },
    ];

    // 60개월, general, 2026-10-15 -> p1만 매칭
    const badges1 = promotionBadges(promotions, { term: 60, channel: "general", now: "2026-10-15" });
    expect(badges1).toHaveLength(1);
    expect(badges1[0].id).toBe("p1");
    expect(badges1[0].text).toBe("6개월 반값");

    // 36개월 -> 약정 불일치로 0개
    const badges2 = promotionBadges(promotions, { term: 36, channel: "general", now: "2026-10-15" });
    expect(badges2).toHaveLength(0);

    // special 채널 -> p3 매칭
    const badges3 = promotionBadges(promotions, { term: 60, channel: "special", now: "2026-10-15" });
    expect(badges3).toHaveLength(1);
    expect(badges3[0].id).toBe("p3");
    expect(badges3[0].text).toBe("등록비 면제");
  });

  it("quoteFor 래퍼 호출 검증", () => {
    const quote = quoteFor({ priceTable: dummyPriceTable }, DEFAULT_PRICING_RULES, {
      term: 60,
      careType: "visit",
    });
    expect(quote).not.toBeNull();
    expect(quote?.monthlyFee).toBe(29000);
  });
});
