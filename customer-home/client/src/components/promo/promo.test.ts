import { describe, it, expect } from "vitest";
import { parseUtm } from "./useUtmParams";
import { PROMO, pickPromoRepresentative } from "./promoContent";
import { resolveProductIds, buildPromoPayload } from "./usePromoSubmit";
import {
  SLUG_RE,
  normalizeLandingSlug,
  generateLandingSlug,
  buildPromoSource,
} from "./landingSlug";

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
  it("has valid heroCollage configuration", () => {
    expect(PROMO.heroCollage).toHaveLength(4);
    expect(PROMO.heroCollage.map((c) => c.key)).toEqual(["purifier", "air", "bidet", "mattress"]);
    const imgs = PROMO.heroCollage.map((c) => c.image);
    expect(new Set(imgs).size).toBe(4);
    imgs.forEach((img) => {
      expect(img.startsWith("products/")).toBe(true);
      expect(img.endsWith(".thumb.webp")).toBe(true);
    });
  });
});

describe("resolveProductIds", () => {
  const products = [
    { id: "p1", category: "공기청정기" },
    { id: "p2", category: "정수기" },
  ];

  it("resolves slug to catalog Korean label for air and purifier", () => {
    expect(resolveProductIds("air", products)).toEqual(["p1"]);
    expect(resolveProductIds("purifier", products, "fallback")).toEqual(["p2"]);
  });

  it("falls back to fallbackId when category is empty", () => {
    expect(resolveProductIds("", products, "fallback")).toEqual(["fallback"]);
    expect(resolveProductIds("", products)).toEqual([]);
  });

  it("returns empty array for nonexistent slug even if fallbackId is given", () => {
    expect(resolveProductIds("unknown_slug", products, "fallback")).toEqual([]);
  });

  it("prioritizes product with image when multiple match", () => {
    const multi = [
      { id: "p1-no-img", category: "공기청정기", image: "" },
      { id: "p1-with-img", category: "공기청정기", image: "https://r2.coway.com/air.png" },
    ];
    expect(resolveProductIds("air", multi)).toEqual(["p1-with-img"]);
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

describe("landingSlug", () => {
  it("normalizes valid slug to lowercase", () => {
    expect(normalizeLandingSlug("7F3K9Q2M")).toBe("7f3k9q2m");
  });

  it("returns null for invalid or short slug", () => {
    expect(normalizeLandingSlug("ab")).toBeNull();
  });

  it("generates slug that matches SLUG_RE and produces 0 duplicates in 100 iterations", () => {
    const slugs = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const slug = generateLandingSlug();
      expect(SLUG_RE.test(slug)).toBe(true);
      slugs.add(slug);
    }
    expect(slugs.size).toBe(100);
  });

  it("builds promo source with landing slug and utm parameters", () => {
    const result = buildPromoSource("abc123", { utm_source: "meta" });
    expect(result.landing).toBe("/p/abc123");
    expect(result.landingSlug).toBe("abc123");
    expect(result.utm_source).toBe("meta");
  });

  it("builds promo source with default /promo when slug is null", () => {
    const result = buildPromoSource(null, {});
    expect(result.landing).toBe("/promo");
    expect(result.landingSlug).toBeUndefined();
  });
});

describe("buildPromoPayload", () => {
  it("maps marketing: true to marketingConsent: true, and unassigned/false to false", () => {
    const base = { name: "홍길동", phone: "010-1234-5678", consent: true };
    expect(buildPromoPayload({ values: { ...base, marketing: true } }).marketingConsent).toBe(true);
    expect(buildPromoPayload({ values: base }).marketingConsent).toBe(false);
    expect(buildPromoPayload({ values: { ...base, marketing: false } }).marketingConsent).toBe(false);
  });

  it("generates distinct idempotencyKey across multiple calls", () => {
    const base = { name: "홍길동", phone: "010-1234-5678", consent: true };
    const p1 = buildPromoPayload({ values: base });
    const p2 = buildPromoPayload({ values: base });
    expect(p1.idempotencyKey).toBeTruthy();
    expect(p2.idempotencyKey).toBeTruthy();
    expect(p1.idempotencyKey).not.toBe(p2.idempotencyKey);
  });
});
