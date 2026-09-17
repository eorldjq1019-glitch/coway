import { describe, it, expect } from "vitest";
import { parseUtm } from "./useUtmParams";
import { PROMO } from "./promoContent";

describe("Promo UTM parser", () => {
  it("parses valid UTM and click parameters", () => {
    const search = "?utm_source=meta&utm_medium=cpc&utm_campaign=summer&utm_content=banner1&utm_term=purifier&fbclid=abc123xyz";
    const result = parseUtm(search);
    expect(result).toEqual({
      utm_source: "meta",
      utm_medium: "cpc",
      utm_campaign: "summer",
      utm_content: "banner1",
      utm_term: "purifier",
      fbclid: "abc123xyz",
    });
  });

  it("handles empty or missing search query", () => {
    expect(parseUtm("")).toEqual({});
    expect(parseUtm("?")).toEqual({});
  });

  it("ignores unrelated query parameters", () => {
    const search = "?foo=bar&test=123&utm_source=naver&other=value";
    const result = parseUtm(search);
    expect(result).toEqual({
      utm_source: "naver",
    });
  });
});

describe("PROMO content integrity", () => {
  it("has at least 4 benefits", () => {
    expect(PROMO.benefits.length).toBeGreaterThanOrEqual(4);
  });

  it("has exactly 3 steps", () => {
    expect(PROMO.steps.length).toBe(3);
  });

  it("all category images and hero image start with /products/", () => {
    expect(PROMO.heroImage.startsWith("/products/")).toBe(true);
    for (const [, imgPath] of Object.entries(PROMO.categoryImage)) {
      expect(imgPath.startsWith("/products/")).toBe(true);
    }
  });

  it("has no duplicates in productOrder", () => {
    const set = new Set(PROMO.productOrder);
    expect(set.size).toBe(PROMO.productOrder.length);
  });
});
