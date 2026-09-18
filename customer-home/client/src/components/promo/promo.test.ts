import { describe, it, expect } from "vitest";
import { parseUtm } from "./useUtmParams";
import { PROMO, pickPromoRepresentative } from "./promoContent";
import { resolveProductIds } from "./usePromoSubmit";
import { isPromoHost, promoCanonical } from "./promoHost";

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

  it("has maxPerCategory set to 1", () => {
    expect(PROMO.maxPerCategory).toBe(1);
  });
});

describe("resolveProductIds", () => {
  const mockProducts = [
    { id: "prod-water-1", category: "purifier" },
    { id: "prod-water-2", category: "purifier" },
    { id: "prod-air-1", category: "air" },
  ];

  it("prioritizes matching category first product id over fallback", () => {
    const result = resolveProductIds("purifier", mockProducts, "prod-fallback");
    expect(result).toEqual(["prod-water-1"]);
  });

  it("falls back to fallbackId when category is empty", () => {
    const resultWithFallback = resolveProductIds("", mockProducts, "prod-fallback");
    expect(resultWithFallback).toEqual(["prod-fallback"]);

    const resultWithoutFallback = resolveProductIds("", mockProducts);
    expect(resultWithoutFallback).toEqual([]);
  });

  it("returns empty array for nonexistent category even if fallbackId is given", () => {
    const result = resolveProductIds("unknown_cat", mockProducts, "prod-fallback");
    expect(result).toEqual([]);
  });
});

describe("pickPromoRepresentative", () => {
  it("(a) selects product with image before product without image", () => {
    const products = [
      { id: "p-no-img", category: "purifier", name: "정수기 기본", image: "" },
      { id: "p-with-img", category: "purifier", name: "아이콘 정수기", image: "https://r2.coway.com/icon.webp" },
      { id: "p-with-img-2", category: "purifier", name: "노블 정수기", image: "https://r2.coway.com/noble.webp" },
    ];
    const rep = pickPromoRepresentative(products, "purifier");
    expect(rep).toBeDefined();
    expect(rep?.id).toBe("p-with-img");
    expect(rep?.name).toBe("아이콘 정수기");
    expect(rep?.image).toBe("https://r2.coway.com/icon.webp");
  });

  it("(b) selects first product and falls back to static PNG when no products have image", () => {
    const products = [
      { id: "p-no-img-1", category: "air", name: "공기청정기 A", image: "" },
      { id: "p-no-img-2", category: "air", name: "공기청정기 B" },
    ];
    const rep = pickPromoRepresentative(products, "air");
    expect(rep).toBeDefined();
    expect(rep?.id).toBe("p-no-img-1");
    expect(rep?.name).toBe("공기청정기 A");
    const image = rep?.image || PROMO.categoryImage.air || PROMO.heroImage;
    expect(image).toBe(PROMO.categoryImage.air);
  });

  it("(c) returns undefined when category has no products", () => {
    const products = [
      { id: "p-1", category: "purifier", name: "정수기 1", image: "https://r2.coway.com/icon.webp" },
    ];
    const rep = pickPromoRepresentative(products, "dehumidifier");
    expect(rep).toBeUndefined();
  });

  it("supports matching category by Korean label as well", () => {
    const products = [
      { id: "p-kr", category: "정수기", name: "정수기 한글", image: "https://r2.coway.com/kr.webp" },
    ];
    const rep = pickPromoRepresentative(products, "purifier");
    expect(rep).toBeDefined();
    expect(rep?.id).toBe("p-kr");
  });
});

describe("promoHost", () => {
  it("detects promo host prefix", () => {
    expect(isPromoHost("promo.cowaygoodlife.kr")).toBe(true);
  });

  it("detects non-promo host", () => {
    expect(isPromoHost("coway.cowaygoodlife.kr")).toBe(false);
  });

  it("returns canonical url for promo host and default host", () => {
    expect(promoCanonical("promo.cowaygoodlife.kr", "/")).toBe(
      "https://promo.cowaygoodlife.kr/"
    );
    expect(promoCanonical("coway.cowaygoodlife.kr", "/promo")).toBe(
      "https://coway.cowaygoodlife.kr/promo"
    );
  });
});
