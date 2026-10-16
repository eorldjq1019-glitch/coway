import { describe, it, expect } from "vitest";
import { isHeroBannerVisible } from "./sections/homeHeroFilter";
import { bannerDeadlineLabel, selectDefaultPriceCell, minMonthlyFromTable } from "./sections/homeTopLogic";
import type { PriceTable } from "@shared/pricing";

describe("FX3A tests", () => {
  describe("isHeroBannerVisible", () => {
    const now = new Date("2026-10-16T12:00:00.000Z");

    it("returns true when endAt is missing", () => {
      expect(isHeroBannerVisible({}, now)).toBe(true);
      expect(isHeroBannerVisible({ endAt: null }, now)).toBe(true);
      expect(isHeroBannerVisible({ endAt: undefined }, now)).toBe(true);
      expect(isHeroBannerVisible(null, now)).toBe(true);
    });

    it("returns true when endAt is 31 days in future (deadline label is null)", () => {
      const endAt = new Date(now.getTime() + 31 * 24 * 60 * 60 * 1000).toISOString();
      expect(isHeroBannerVisible({ endAt }, now)).toBe(true);
      expect(bannerDeadlineLabel(endAt, now)).toBeNull();
    });

    it("returns true when endAt is 3 days in future (deadline label exists)", () => {
      const endAt = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000).toISOString();
      expect(isHeroBannerVisible({ endAt }, now)).toBe(true);
      expect(bannerDeadlineLabel(endAt, now)).not.toBeNull();
    });

    it("returns false when endAt is yesterday", () => {
      const endAt = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
      expect(isHeroBannerVisible({ endAt }, now)).toBe(false);
    });

    it("returns false when endAt is exactly same time as now", () => {
      const endAt = now.toISOString();
      expect(isHeroBannerVisible({ endAt }, now)).toBe(false);
    });

    it("returns false when endAt is invalid string like 'abc'", () => {
      expect(isHeroBannerVisible({ endAt: "abc" }, now)).toBe(false);
    });
  });

  describe("selectDefaultPriceCell general channel", () => {
    it("selects general cell even when cheaper special cell exists", () => {
      const table: PriceTable = {
        terms: [36],
        cells: {
          "general:36:visit": { monthlyFee: 39900 },
          "special:36:visit": { monthlyFee: 29900 },
        },
      };
      const cell = selectDefaultPriceCell(table);
      expect(cell?.monthlyFee).toBe(39900);
      expect(cell?.careType).toBe("visit");
    });

    it("returns null when no general cell exists (only special cells)", () => {
      const table: PriceTable = {
        terms: [36],
        cells: {
          "special:36:visit": { monthlyFee: 29900 },
        },
      };
      expect(selectDefaultPriceCell(table)).toBeNull();
    });
  });

  describe("minMonthlyFromTable general channel", () => {
    it("returns general monthlyFee even when cheaper special cell exists", () => {
      const table: PriceTable = {
        terms: [36],
        cells: {
          "general:36:visit": { monthlyFee: 39900 },
          "special:36:visit": { monthlyFee: 29900 },
        },
      };
      const res = minMonthlyFromTable(table);
      expect(res?.monthlyFee).toBe(39900);
      expect(res?.term).toBe(36);
      expect(res?.careType).toBe("visit");
    });

    it("returns null when no general cell exists (only special cells)", () => {
      const table: PriceTable = {
        terms: [36],
        cells: {
          "special:36:visit": { monthlyFee: 29900 },
        },
      };
      expect(minMonthlyFromTable(table)).toBeNull();
    });
  });
});
