import { describe, it, expect } from "vitest";
import { computeCartTotals } from "./cartQuote";

const priceTable = {
  terms: [36, 60, 72],
  careTypes: [{ type: "self", cycleMonths: 6, label: "셀프" }],
  cells: {
    "general:36:self": { monthlyFee: 39900 },
    "general:60:self": { monthlyFee: 29900 },
    "general:72:self": { monthlyFee: 25900 },
  },
  autoDebitIncluded: false,
  version: 1,
} as any;

const product = { monthlyFee: 29900, priceTable };

describe("computeCartTotals (CL-C1 #3 약정 기간 반영)", () => {
  it("같은 상품이라도 term36 과 term60 의 금액이 다르다", () => {
    const term36 = computeCartTotals([product], 36);
    const term60 = computeCartTotals([product], 60);

    expect(term36.exact).toBe(true);
    expect(term60.exact).toBe(true);
    expect(term36.rawMonthly).toBe(39900);
    expect(term60.rawMonthly).toBe(29900);
    expect(term36.rawMonthly).not.toBe(term60.rawMonthly);
    expect(term36.monthly).not.toBe(term60.monthly);
  });

  it("term72 도 별도 가격표 셀을 읽는다", () => {
    expect(computeCartTotals([product], 72).rawMonthly).toBe(25900);
  });

  it("가격표가 없으면 exact=false 이고 약정별 rentalPlans 로 폴백한다", () => {
    const legacy = { monthlyFee: 18900, rentalPlans: { "3년": 22900, "5년": 18900 } };
    expect(computeCartTotals([legacy], 36).exact).toBe(false);
    expect(computeCartTotals([legacy], 36).rawMonthly).toBe(22900);
    expect(computeCartTotals([legacy], 60).rawMonthly).toBe(18900);
  });

  it("2대 이상이면 결합 할인이 붙어 월 합계가 정상가보다 낮다", () => {
    const totals = computeCartTotals([product, product], 60);
    expect(totals.rawMonthly).toBe(59800);
    expect(totals.bundleDiscount).toBeGreaterThan(0);
    expect(totals.monthly).toBeLessThan(totals.rawMonthly);
  });
});
