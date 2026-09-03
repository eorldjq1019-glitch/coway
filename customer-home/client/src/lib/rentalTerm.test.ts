import { describe, expect, it } from "vitest";
import {
  RENTAL_TERMS,
  isRentalTerm,
  parseLegacyTerm,
  termToYears,
  formatTerm,
} from "./rentalTerm";

describe("rentalTerm enum & conversion", () => {
  it("defines 36, 60, 72 months terms", () => {
    expect(RENTAL_TERMS).toEqual([36, 60, 72]);
  });

  it("checks isRentalTerm", () => {
    expect(isRentalTerm(36)).toBe(true);
    expect(isRentalTerm(60)).toBe(true);
    expect(isRentalTerm(72)).toBe(true);
    expect(isRentalTerm(24)).toBe(false);
    expect(isRentalTerm("60")).toBe(false);
  });

  it("converts termToYears", () => {
    expect(termToYears(36)).toBe(3);
    expect(termToYears(60)).toBe(5);
    expect(termToYears(72)).toBe(6);
  });

  it("parses legacy term strings correctly", () => {
    expect(parseLegacyTerm("3년")).toBe(36);
    expect(parseLegacyTerm("5년")).toBe(60);
    expect(parseLegacyTerm("6년")).toBe(72);
    expect(parseLegacyTerm("36")).toBe(36);
    expect(parseLegacyTerm("60")).toBe(60);
    expect(parseLegacyTerm("72")).toBe(72);
    expect(parseLegacyTerm(60)).toBe(60);
    expect(parseLegacyTerm("알수없음")).toBe(60);
    expect(parseLegacyTerm(undefined)).toBe(60);
    expect(parseLegacyTerm(null)).toBe(60);
  });

  it("formats term string with and without translator", () => {
    expect(formatTerm(60)).toBe("5년 (60개월)");
    const mockT = (_key: string, opts?: any) => `${opts.years} Years (${opts.months} Months)`;
    expect(formatTerm(36, mockT)).toBe("3 Years (36 Months)");
  });
});
