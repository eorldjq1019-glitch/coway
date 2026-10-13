import { describe, it, expect } from "vitest";
import { hasPriceCells, resolveMonthlyFee } from "./productFormFee";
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
});
