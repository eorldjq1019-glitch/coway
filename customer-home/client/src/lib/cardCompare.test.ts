import { describe, expect, it } from "vitest";
import { computeCardCompare } from "./cardCompare";
import { AffiliateCardRule } from "../../../shared/pricing";

const sampleCards: AffiliateCardRule[] = [
  {
    issuer: "신한",
    annualFee: 15000,
    tiers: [
      { minSpend: 300000, discount: 13000 },
      { minSpend: 700000, discount: 17000 },
      { minSpend: 1500000, discount: 30000 },
    ],
  },
  {
    issuer: "현대",
    annualFee: 20000,
    tiers: [
      { minSpend: 300000, discount: 15000 },
      { minSpend: 700000, discount: 20000 },
    ],
  },
];

describe("M19: 제휴카드 비교 산식 검증 (cardCompare.test.ts)", () => {
  it("1. 구간 선택: 30만원 실적 선택 시 해당 티어 할인이 정상 계산된다", () => {
    const baseFee = 35000;
    const res = computeCardCompare(baseFee, sampleCards, 300000);

    const hyundai = res.find((r) => r.issuer === "현대");
    expect(hyundai).toBeDefined();
    expect(hyundai?.discount).toBe(15000);
    expect(hyundai?.netMonthlyFee).toBe(20000);

    const shinhan = res.find((r) => r.issuer === "신한");
    expect(shinhan).toBeDefined();
    expect(shinhan?.discount).toBe(13000);
    expect(shinhan?.netMonthlyFee).toBe(22000);
  });

  it("2. 구간 선택: 70만원 실적 선택 시 70만원 티어 할인이 적용된다", () => {
    const baseFee = 35000;
    const res = computeCardCompare(baseFee, sampleCards, 700000);

    const hyundai = res.find((r) => r.issuer === "현대");
    expect(hyundai?.discount).toBe(20000);
    expect(hyundai?.netMonthlyFee).toBe(15000);

    const shinhan = res.find((r) => r.issuer === "신한");
    expect(shinhan?.discount).toBe(17000);
    expect(shinhan?.netMonthlyFee).toBe(18000);
  });

  it("3. 연회비 반영: annualNetBenefit = discount * 12 - annualFee", () => {
    const res = computeCardCompare(35000, sampleCards, 300000);
    const hyundai = res.find((r) => r.issuer === "현대");
    // 현대: discount 15,000 * 12 = 180,000 - annualFee 20,000 = 160,000
    expect(hyundai?.annualNetBenefit).toBe(160000);

    const shinhan = res.find((r) => r.issuer === "신한");
    // 신한: discount 13,000 * 12 = 156,000 - annualFee 15,000 = 141,000
    expect(shinhan?.annualNetBenefit).toBe(141000);
  });

  it("4. 빈 카드 배열이 들어와도 에러 없이 빈 배열을 반환한다", () => {
    const res = computeCardCompare(35000, []);
    expect(res).toEqual([]);
  });
});
