import { describe, it, expect } from "vitest";
import {
  CATEGORY_LABELS,
  getCategoryLabel,
  resolveCategoryAlias,
  deduplicatePublishedProducts,
} from "./categoryLabels";
import {
  CATEGORY_LABELS as PARTNERS_CATEGORY_LABELS,
  getCategoryLabel as getPartnersCategoryLabel,
} from "../../partners-recruiting/shared/categoryLabels";

describe("categoryLabels (customer-home)", () => {
  it("onebody slug maps to '원바디 매트리스'", () => {
    expect(getCategoryLabel("onebody")).toBe("원바디 매트리스");
    expect(CATEGORY_LABELS.onebody).toBe("원바디 매트리스");
  });

  it("customer-home and partners categoryLabels exports are deep-equal", () => {
    expect(CATEGORY_LABELS).toEqual(PARTNERS_CATEGORY_LABELS);
    expect(getCategoryLabel("purifier")).toBe(getPartnersCategoryLabel("purifier"));
    expect(getCategoryLabel("onebody")).toBe(getPartnersCategoryLabel("onebody"));
    expect(getCategoryLabel("style")).toBe("의류청정기");
  });

  it("CATEGORY_ALIASES maps all aliases correctly", () => {
    expect(resolveCategoryAlias("의류관리기")).toBe("의류청정기");
    expect(resolveCategoryAlias("의류청정")).toBe("의류청정기");
    expect(resolveCategoryAlias("정수기")).toBe("정수기");
    expect(resolveCategoryAlias(null)).toBe("");
  });

  it("deduplicatePublishedProducts hides default product when matched with manifest and copies price", () => {
    const defaultProduct = {
      id: "prod-style-01",
      model: "FAD-01S",
      manufacturerModelNumber: "FAD-01S",
      monthlyFee: 39900,
      rentalPlans: { "36": 39900 },
      source: "default",
    };
    const manifestProduct = {
      id: "mf-p-style-01",
      model: "FAD-01S",
      manufacturerModelNumber: "FAD-01S",
      monthlyFee: null,
      source: "manifest",
      variants: [{ id: "v1", modelCode: "FAD-01S", colorName: "화이트", thumbUrl: "/thumb.png" }],
    };
    const anotherProduct = {
      id: "prod-water-01",
      model: "CHP-7211N",
      manufacturerModelNumber: "CHP-7211N",
      monthlyFee: 29900,
      source: "default",
    };

    const deduplicated = deduplicatePublishedProducts([defaultProduct, manifestProduct, anotherProduct]);
    expect(deduplicated).toHaveLength(2);
    expect(deduplicated.find((p) => p.id === defaultProduct.id)).toBeUndefined();
    const matchedMf = deduplicated.find((p) => p.id === manifestProduct.id);
    expect(matchedMf).toBeDefined();
    expect(matchedMf?.monthlyFee).toBe(39900);
    expect(matchedMf?.rentalPlans).toEqual({ "36": 39900 });
  });
});

