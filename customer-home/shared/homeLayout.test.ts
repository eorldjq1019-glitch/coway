import { describe, it, expect } from "vitest";
import {
  DEFAULT_HOME_LAYOUT,
  normalizeHomeLayout,
  type SectionId,
} from "./homeLayout";

describe("shared/homeLayout", () => {
  const EXPECTED_FIXED_CATEGORY_GROUPS = [
    {
      name: "정수기·연수기",
      subCategories: ["정수기", "연수기"],
      fallbackQuery: "정수기",
    },
    {
      name: "공기청정기",
      subCategories: ["공기청정기", "가습기", "제습기", "에어컨"],
      fallbackQuery: "공기청정기",
    },
    {
      name: "비데·의류청정기",
      subCategories: ["비데", "의류청정기"],
      fallbackQuery: "비데",
    },
    {
      name: "매트리스·침대",
      subCategories: ["매트리스", "침대프레임", "원바디 매트리스"],
      fallbackQuery: "매트리스",
    },
    {
      name: "주방가전",
      subCategories: ["인덕션", "음식물처리기"],
      fallbackQuery: "주방가전",
    },
    {
      name: "안마베드",
      subCategories: ["안마베드"],
      fallbackQuery: "안마베드",
    },
  ];

  const EXPECTED_PRODUCT_FINDER = {
    needs: {
      물: ["정수기", "연수기"],
      공기: ["공기청정기", "가습기", "제습기", "에어컨"],
      위생: ["비데", "의류청정기"],
      수면: ["매트리스", "침대프레임", "원바디 매트리스"],
      요리: ["인덕션", "음식물처리기", "전기레인지"],
      휴식: ["안마의자", "안마베드"],
    },
    spaces: {
      주방: ["정수기", "인덕션", "음식물처리기", "전기레인지"],
      거실: ["공기청정기", "제습기", "에어컨", "안마의자", "안마베드", "가습기"],
      욕실: ["비데", "연수기"],
      침실: ["매트리스", "침대프레임", "원바디 매트리스", "가습기", "공기청정기", "의류청정기"],
    },
  };

  it("DEFAULT_HOME_LAYOUT matches hardcoded literals in existing code", () => {
    expect(DEFAULT_HOME_LAYOUT.categoryShortcuts).toEqual(
      EXPECTED_FIXED_CATEGORY_GROUPS
    );
    expect(DEFAULT_HOME_LAYOUT.productFinder).toEqual(EXPECTED_PRODUCT_FINDER);
    expect(DEFAULT_HOME_LAYOUT.recommendProductIds).toEqual([]);
    expect(DEFAULT_HOME_LAYOUT.version).toBe(1);
    expect(DEFAULT_HOME_LAYOUT.sections.every((s) => s.visible)).toBe(true);
  });

  describe("normalizeHomeLayout boundary cases", () => {
    it("handles empty or invalid inputs by returning DEFAULT", () => {
      expect(normalizeHomeLayout(null)).toEqual(DEFAULT_HOME_LAYOUT);
      expect(normalizeHomeLayout(undefined)).toEqual(DEFAULT_HOME_LAYOUT);
      expect(normalizeHomeLayout({})).toEqual(DEFAULT_HOME_LAYOUT);
      expect(normalizeHomeLayout("")).toEqual(DEFAULT_HOME_LAYOUT);
    });

    it("filters out unknown section IDs and preserves known ones", () => {
      const raw = {
        sections: [
          { id: "hero", visible: true },
          { id: "unknownSection" as SectionId, visible: true },
          { id: "best", visible: true },
        ],
      };
      const normalized = normalizeHomeLayout(raw);
      expect(normalized.sections.map((s) => s.id)).not.toContain("unknownSection");
      expect(normalized.sections.map((s) => s.id)).toEqual([
        "hero",
        "categoryShortcuts",
        "best",
        "recommend",
        "productFinder",
        "review",
        "video",
        "benefit",
        "quickConsult",
      ]);
    });

    it("moves hero to index 0 even if placed later in raw sections", () => {
      const raw = {
        sections: [
          { id: "best", visible: true },
          { id: "hero", visible: true },
          { id: "review", visible: true },
        ],
      };
      const normalized = normalizeHomeLayout(raw);
      expect(normalized.sections[0].id).toBe("hero");
    });

    it("forces quickConsult visible to true even if set to false", () => {
      const raw = {
        sections: [
          { id: "hero", visible: true },
          { id: "quickConsult", visible: false },
        ],
      };
      const normalized = normalizeHomeLayout(raw);
      const qc = normalized.sections.find((s) => s.id === "quickConsult");
      expect(qc?.visible).toBe(true);
    });

    it("slices categoryShortcuts to max 8 when 9 items are provided", () => {
      const nineShortcuts = Array.from({ length: 9 }).map((_, i) => ({
        name: `카테고리 ${i + 1}`,
        subCategories: [`분류 ${i + 1}`],
        fallbackQuery: `검색어 ${i + 1}`,
      }));
      const raw = { categoryShortcuts: nineShortcuts };
      const normalized = normalizeHomeLayout(raw);
      expect(normalized.categoryShortcuts).toHaveLength(8);
      expect(normalized.categoryShortcuts[0].name).toBe("카테고리 1");
      expect(normalized.categoryShortcuts[7].name).toBe("카테고리 8");
    });

    it("falls back to DEFAULT categoryShortcuts when 3 items are provided (< 4)", () => {
      const threeShortcuts = Array.from({ length: 3 }).map((_, i) => ({
        name: `카테고리 ${i + 1}`,
        subCategories: [`분류 ${i + 1}`],
        fallbackQuery: `검색어 ${i + 1}`,
      }));
      const raw = { categoryShortcuts: threeShortcuts };
      const normalized = normalizeHomeLayout(raw);
      expect(normalized.categoryShortcuts).toEqual(DEFAULT_HOME_LAYOUT.categoryShortcuts);
    });

    it("preserves valid categoryShortcuts when length is between 4 and 8", () => {
      const fiveShortcuts = Array.from({ length: 5 }).map((_, i) => ({
        name: `카테고리 ${i + 1}`,
        subCategories: [`분류 ${i + 1}`],
        fallbackQuery: `검색어 ${i + 1}`,
      }));
      const raw = { categoryShortcuts: fiveShortcuts };
      const normalized = normalizeHomeLayout(raw);
      expect(normalized.categoryShortcuts).toHaveLength(5);
    });
  });
});
