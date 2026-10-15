import { describe, it, expect } from "vitest";
import {
  parseSitemapLocs,
  shouldExcludeLink,
  normalizeLink,
  DEFAULT_BASE,
} from "./crawl-store-links.mjs";

describe("crawlStoreLinks pure functions", () => {
  it("parseSitemapLocs extracts urls correctly", () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
    <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
      <url><loc>https://coway.cowaygoodlife.kr/</loc></url>
      <url><loc>https://coway.cowaygoodlife.kr/products/water-icon</loc></url>
    </urlset>`;
    const urls = parseSitemapLocs(xml);
    expect(urls).toEqual([
      "https://coway.cowaygoodlife.kr/",
      "https://coway.cowaygoodlife.kr/products/water-icon",
    ]);
  });

  it("shouldExcludeLink filters out excluded paths and protocols", () => {
    expect(shouldExcludeLink("tel:010-1234-5678")).toBe(true);
    expect(shouldExcludeLink("mailto:test@example.com")).toBe(true);
    expect(shouldExcludeLink("javascript:void(0)")).toBe(true);
    expect(shouldExcludeLink("/ops-admin/dashboard")).toBe(true);
    expect(shouldExcludeLink("/m/CW123456")).toBe(true);
    expect(shouldExcludeLink("/m")).toBe(true);
    expect(shouldExcludeLink("https://coway.cowaygoodlife.kr/ops-f4zbc3ay/users")).toBe(true);
    expect(shouldExcludeLink("/images/logo.png")).toBe(true);
    expect(shouldExcludeLink("/document.pdf")).toBe(true);

    // Allowed links
    expect(shouldExcludeLink("/")).toBe(false);
    expect(shouldExcludeLink("/benefits")).toBe(false);
    expect(shouldExcludeLink("/products/chp-7211n")).toBe(false);
    expect(shouldExcludeLink("/reviews")).toBe(false);
  });

  it("normalizeLink resolves relative links, strips hashes, strips utm, and normalizes trailing slashes", () => {
    const base = "https://coway.cowaygoodlife.kr";
    expect(normalizeLink("/products", "https://coway.cowaygoodlife.kr/", base)).toBe(
      "https://coway.cowaygoodlife.kr/products"
    );
    expect(normalizeLink("/benefits#faq", "https://coway.cowaygoodlife.kr/", base)).toBe(
      "https://coway.cowaygoodlife.kr/benefits"
    );
    expect(normalizeLink("https://external.com/page", "https://coway.cowaygoodlife.kr/", base)).toBeNull();
    expect(normalizeLink("/ops-admin", "https://coway.cowaygoodlife.kr/", base)).toBeNull();

    // utm param removal
    expect(normalizeLink("/products?utm_source=fb&utm_medium=cpc&model=chp", "https://coway.cowaygoodlife.kr/", base)).toBe(
      "https://coway.cowaygoodlife.kr/products?model=chp"
    );

    // Trailing slash removal
    expect(normalizeLink("/products/", "https://coway.cowaygoodlife.kr/", base)).toBe(
      "https://coway.cowaygoodlife.kr/products"
    );
    expect(normalizeLink("/", "https://coway.cowaygoodlife.kr/", base)).toBe(
      "https://coway.cowaygoodlife.kr/"
    );
  });

  it("deduplicates normalized URLs", () => {
    const base = "https://coway.cowaygoodlife.kr";
    const rawLinks = [
      "/products",
      "/products/",
      "/products#section1",
      "/products?utm_source=naver",
      "/benefits",
    ];
    const normalized = new Set();
    for (const link of rawLinks) {
      const norm = normalizeLink(link, base, base);
      if (norm) normalized.add(norm);
    }
    expect(Array.from(normalized)).toEqual([
      "https://coway.cowaygoodlife.kr/products",
      "https://coway.cowaygoodlife.kr/benefits",
    ]);
  });
});
