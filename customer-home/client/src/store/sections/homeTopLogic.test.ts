import { describe, it, expect } from "vitest";
import {
  minMonthlyFromTable,
  selectDefaultPriceCell,
  categoryTiles,
  fixedGroupCategoryTiles,
  bestCardModel,
  bannerDeadlineLabel,
  formatTermCare,
  FIXED_CATEGORY_GROUPS,
} from "./homeTopLogic";
import type { PriceTable } from "@shared/pricing";
import type { StoreCategoryNode } from "@shared/storeTypes";

describe("homeTopLogic", () => {
  describe("minMonthlyFromTable", () => {
    it("returns null when cells are missing or empty", () => {
      expect(minMonthlyFromTable(null)).toBeNull();
      expect(minMonthlyFromTable({ terms: [], careTypes: [], cells: {} })).toBeNull();
    });

    it("returns minimum monthlyFee across general cells only (special excluded)", () => {
      const table: PriceTable = {
        terms: [36, 60, 72],
        careTypes: ["visit", "self"],
        cells: {
          "general:36:visit": { monthlyFee: 35000 },
          "general:60:visit": { monthlyFee: 29000 },
          "general:72:self": { monthlyFee: 24000 },
          "general:72:visit": { monthlyFee: 27000 },
          "special:72:self": { monthlyFee: 22000 },
        },
      };
      const res = minMonthlyFromTable(table);
      expect(res).toEqual({
        monthlyFee: 24000,
        term: 72,
        careType: "self",
      });
    });

    it("ignores non-positive and NaN fees", () => {
      const table: PriceTable = {
        terms: [36],
        careTypes: ["self"],
        cells: {
          "general:36:self": { monthlyFee: 0 },
          "general:36:visit": { monthlyFee: -100 },
        },
      };
      expect(minMonthlyFromTable(table)).toBeNull();
    });
  });

  describe("selectDefaultPriceCell", () => {
    it("prefers longest term and visit care", () => {
      const table: PriceTable = {
        terms: [36, 60, 72],
        careTypes: ["visit", "self"],
        cells: {
          "general:60:visit": { monthlyFee: 30000, listFee: 35000 },
          "general:72:self": { monthlyFee: 25000 },
          "general:72:visit": { monthlyFee: 28000, listFee: 32000, promoFee: 24000, promoMonths: 6 },
        },
      };
      const cell = selectDefaultPriceCell(table);
      expect(cell).toEqual({
        monthlyFee: 28000,
        listFee: 32000,
        promoFee: 24000,
        promoMonths: 6,
        term: 72,
        careType: "visit",
      });
    });

    it("falls back to self care if visit care not present for longest term", () => {
      const table: PriceTable = {
        terms: [36, 72],
        careTypes: ["self"],
        cells: {
          "general:72:self": { monthlyFee: 26000 },
        },
      };
      const cell = selectDefaultPriceCell(table);
      expect(cell).toEqual({
        monthlyFee: 26000,
        listFee: undefined,
        promoFee: undefined,
        promoMonths: undefined,
        term: 72,
        careType: "self",
      });
    });
  });

  describe("categoryTiles", () => {
    it("excludes 0-product categories, sorts descending by count, and caps at 6", () => {
      const tree: StoreCategoryNode[] = [
        { id: "c1", slug: "c1", name: "카테1", productIds: ["p1", "p2"], order: 1 },
        { id: "c2", slug: "c2", name: "카테2", productIds: ["p3"], order: 2 },
        { id: "c3", slug: "c3", name: "카테3", productIds: [], order: 3 },
        { id: "c4", slug: "c4", name: "카테4", productIds: ["p4", "p5", "p6"], order: 4 },
      ];
      const products = [
        { id: "p1", priceTable: { cells: { "general:36:visit": { monthlyFee: 30000 } } } },
        { id: "p2", priceTable: { cells: { "general:60:self": { monthlyFee: 25000 } } } },
        { id: "p3", priceTable: null },
        { id: "p4" },
        { id: "p5" },
        { id: "p6" },
      ];

      const tiles = categoryTiles(tree, products);
      expect(tiles).toHaveLength(3);
      expect(tiles[0].slug).toBe("c4");
      expect(tiles[0].count).toBe(3);
      expect(tiles[1].slug).toBe("c1");
      expect(tiles[1].count).toBe(2);
      expect(tiles[1].minFee).toBe(25000);
      expect(tiles[1].minTerm).toBe(60);
      expect(tiles[1].minCare).toBe("self");
    });
  });

  describe("fixedGroupCategoryTiles", () => {
    it("groups fixed categories and calculates min fee", () => {
      const tree: StoreCategoryNode[] = [
        { id: "water-care", slug: "water-care", name: "정수기", productCategories: ["정수기", "연수기"] },
        { id: "air-care", slug: "air-care", name: "공기청정기", productCategories: ["공기청정기"] },
      ];
      const products = [
        { id: "p1", category: "정수기", priceTable: { cells: { "general:72:visit": { monthlyFee: 19900 } } } },
        { id: "p2", category: "연수기", priceTable: { cells: { "general:60:visit": { monthlyFee: 24000 } } } },
      ];

      const tiles = fixedGroupCategoryTiles(tree, products);
      expect(tiles.length).toBe(1);
      expect(tiles[0].name).toBe("정수기·연수기");
      expect(tiles[0].count).toBe(2);
      expect(tiles[0].minFee).toBe(19900);
      expect(tiles[0].minTerm).toBe(72);
      expect(tiles[0].minCare).toBe("visit");
      expect(tiles[0].slug).toBe("water-care");
    });

    it("supports custom groups passed via parameter", () => {
      const tree: StoreCategoryNode[] = [
        { id: "air-care", slug: "air-care", name: "공기청정기", productCategories: ["공기청정기"] },
      ];
      const products = [
        { id: "p1", category: "공기청정기", priceTable: { cells: { "general:60:visit": { monthlyFee: 25000 } } } },
      ];
      const customGroups = [
        { name: "공기청정기", subCategories: ["공기청정기"], fallbackQuery: "공기청정기" },
      ];
      const tiles = fixedGroupCategoryTiles(tree, products, customGroups);
      expect(tiles.length).toBe(1);
      expect(tiles[0].name).toBe("공기청정기");
    });
  });

  describe("bestCardModel", () => {
    it("creates model with promo when valid promo is active", () => {
      const prod = {
        id: "p1",
        name: "아이콘 정수기 2",
        model: "CHP-7211N",
        variants: [{ imageUrl: "https://example.com/icon2.png" }],
        priceTable: {
          terms: [36, 72],
          cells: {
            "general:72:visit": {
              monthlyFee: 31900,
              listFee: 35900,
              promoFee: 27900,
              promoMonths: 12,
            },
          },
        },
      };
      const model = bestCardModel(prod, 1);
      expect(model).toEqual({
        rank: 1,
        id: "p1",
        name: "아이콘 정수기 2",
        model: "CHP-7211N",
        thumb: "https://example.com/icon2.png",
        listFee: 35900,
        monthlyFee: 31900,
        term: 72,
        careType: "visit",
        promo: { fee: 27900, months: 12 },
      });
    });

    it("sets promo to null if promoFee >= monthlyFee or promoFee <= 0", () => {
      const prod = {
        id: "p2",
        name: "비데",
        priceTable: {
          terms: [36],
          cells: {
            "general:36:visit": {
              monthlyFee: 20000,
              promoFee: 20000,
              promoMonths: 6,
            },
          },
        },
      };
      const model = bestCardModel(prod, 2);
      expect(model?.promo).toBeNull();
    });
  });

  describe("bannerDeadlineLabel", () => {
    it("returns null for missing, invalid or passed dates", () => {
      const now = new Date("2026-10-16T12:00:00Z");
      expect(bannerDeadlineLabel(null, now)).toBeNull();
      expect(bannerDeadlineLabel("invalid-date", now)).toBeNull();
      expect(bannerDeadlineLabel("2026-10-15T00:00:00Z", now)).toBeNull();
    });

    it("returns null if date is more than 30 days away", () => {
      const now = new Date("2026-10-01T00:00:00Z");
      expect(bannerDeadlineLabel("2026-11-05T00:00:00Z", now)).toBeNull();
    });

    it("formats deadline as ~M/D in KST within 30 days", () => {
      const now = new Date("2026-10-16T00:00:00Z");
      const deadline = "2026-10-31T14:59:59Z";
      expect(bannerDeadlineLabel(deadline, now)).toBe("~10/31");
    });
  });

  describe("formatTermCare", () => {
    it("converts 72 months to 6 years and displays care labels", () => {
      expect(formatTermCare(72, "visit")).toBe("6년·방문관리");
      expect(formatTermCare(36, "self")).toBe("3년·자가관리");
      expect(formatTermCare(50, "visit")).toBe("50개월·방문관리");
    });
  });
});
