import { describe, it, expect } from "vitest";
import { hasPriceCells, resolveMonthlyFee, deriveRentalPlans } from "./productFormFee";
import { minMonthlyFee } from "@shared/rentalQuote";

const priced = {
  terms: [36], careTypes: [{ type: "visit", cycleMonths: 4, label: "방문관리" }],
  cells: { "36:visit": { monthlyFee: 30000 } }, autoDebitIncluded: true, version: 1,
};
const empty = { ...priced, cells: {} };

describe("productFormFee", () => {
  it("칸 있는 가격표 → 최저가", () => {
    expect(hasPriceCells(priced)).toBe(true);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(resolveMonthlyFee(priced, 99999)).toBe(minMonthlyFee(priced as any));
  });
  it("cells 비어 있음 + 입력 31900 → 31900", () => {
    expect(resolveMonthlyFee(empty, 31900)).toBe(31900);
  });
  it("가격표 null + 25000 → 25000", () => {
    expect(resolveMonthlyFee(null, 25000)).toBe(25000);
  });
  it("가격표 null + 빈 입력 → 0", () => {
    expect(resolveMonthlyFee(null, "")).toBe(0);
  });

  it("deriveRentalPlans: 36·60 방문/자가 → 3년·5년 최저, 특판 무시, 72 → 6년, 칸 없는 약정 없음", () => {
    const table = {
      terms: [36, 60, 72, 84],
      careTypes: [
        { type: "visit", cycleMonths: 4, label: "방문관리" },
        { type: "self", cycleMonths: 6, label: "셀프관리" },
      ],
      cells: {
        "general:36:visit": { monthlyFee: 35000 },
        "general:36:self": { monthlyFee: 31900 },
        "special:36:visit": { monthlyFee: 20000 },
        "general:60:visit": { monthlyFee: 28000 },
        "general:60:self": { monthlyFee: 26000 },
        "general:72:visit": { monthlyFee: 24000 },
      },
    };
    const plans = deriveRentalPlans(table);
    expect(plans).toEqual({
      "3년": 31900,
      "5년": 26000,
      "6년": 24000,
    });
  });
});
