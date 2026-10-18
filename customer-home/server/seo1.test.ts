import { describe, it, expect, vi } from "vitest";
import { resolveBizInfo, formatStaticBizFooter, buildOrganizationJsonLd } from "../scripts/staticBizInfo.mjs";
import { BUSINESS_INFO_DEFAULTS } from "../shared/businessInfoDefaults.ts";
import { buildProductJsonLd } from "../client/src/components/home/ProductJsonLd";
import { renderStorePage } from "./seo/storeSeoRender.js";
import type { StoreSeoPageData } from "./seo/storeSeoData.js";
import { generateStoreSitemap } from "./seo/storeSitemap.js";
import * as guidesMod from "../shared/guides/index.js";

vi.mock("./db/storeCategories.js", () => ({
  listCategoryTree: vi.fn().mockResolvedValue([
    { slug: "water", name: "정수기", visible: true, children: [] },
  ]),
}));

vi.mock("./routers/products.js", () => ({
  productsRouter: {
    createCaller: () => ({
      published: vi.fn().mockResolvedValue([
        { id: "p-dated", name: "정수기1", updatedAt: "2026-10-15T09:00:00.000Z" },
        { id: "p-no-date", name: "정수기2" },
        { id: "p-invalid-date", name: "정수기3", updatedAt: "invalid-date-string" },
      ]),
    }),
  },
}));

const SAMPLE_TEMPLATE = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <title>기본</title>
</head>
<body>
  <div id="root">
    <!--store-root:start-->
    <section id="static-shell"><h1>셸</h1></section>
    <!--store-root:end-->
  </div>
</body>
</html>`;

describe("SEO1 종합 무결성 검증 (server/seo1.test.ts)", () => {
  it("1. resolveBizInfo: 스냅샷 null → 기본값, companyName 덮어쓰기, 옛 name·phone 수용", () => {
    const fromNull = resolveBizInfo(null);
    expect(fromNull.companyName).toBe(BUSINESS_INFO_DEFAULTS.companyName);
    expect(fromNull.bizNumber).toBe(BUSINESS_INFO_DEFAULTS.bizNumber);
    expect(fromNull.ceoName).toBe(BUSINESS_INFO_DEFAULTS.ceoName);
    expect(fromNull.address).toBe(BUSINESS_INFO_DEFAULTS.address);

    const overridden = resolveBizInfo({ companyName: "새 대리점 상호" });
    expect(overridden.companyName).toBe("새 대리점 상호");
    expect(overridden.bizNumber).toBe(BUSINESS_INFO_DEFAULTS.bizNumber);

    const legacy = resolveBizInfo({ name: "레거시 상호", phone: "010-9999-8888" });
    expect(legacy.companyName).toBe("레거시 상호");
    expect(legacy.csPhone).toBe("010-9999-8888");

    const emptyIgnored = resolveBizInfo({ companyName: "", address: "   " });
    expect(emptyIgnored.companyName).toBe(BUSINESS_INFO_DEFAULTS.companyName);
    expect(emptyIgnored.address).toBe(BUSINESS_INFO_DEFAULTS.address);
  });

  it("2. 정적 셸 ko 푸터: 상호·사업자번호·주소·후불 문구 포함 및 기본값 렌더링", () => {
    const footerHtml = formatStaticBizFooter(null, "ko", {});
    expect(footerHtml).toContain(BUSINESS_INFO_DEFAULTS.companyName);
    expect(footerHtml).toContain(BUSINESS_INFO_DEFAULTS.bizNumber);
    expect(footerHtml).toContain(BUSINESS_INFO_DEFAULTS.address);
    expect(footerHtml).toContain("본 쇼핑몰은 결제 시스템이 없으며, 모든 결제는 후불로 처리됩니다.");
  });

  it("3. Organization JSON-LD: taxID, address, 빈 siteUrl 기본 도메인 대체 및 coway.com 부재", () => {
    const org = buildOrganizationJsonLd(null, "https://coway.cowaygoodlife.kr");
    expect(org["@type"]).toBe("Organization");
    expect(org.taxID).toBe(BUSINESS_INFO_DEFAULTS.bizNumber);
    expect(org.address).toEqual({
      "@type": "PostalAddress",
      streetAddress: BUSINESS_INFO_DEFAULTS.address,
      addressCountry: "KR",
    });
    expect(org.url).toBe("https://coway.cowaygoodlife.kr");
    expect(JSON.stringify(org)).not.toContain("coway.com");
  });

  it("4. 상품 JSON-LD: 2099 삭제, unitCode MON, LeaseOut 포함", () => {
    const products = [{ id: "p1", name: "아이콘 정수기2", monthlyFee: 29900 }];
    const jsonLd = buildProductJsonLd(products);
    const offer = jsonLd[0].offers;

    expect(offer.price).toBe(29900);
    expect(offer.priceValidUntil).toBeUndefined();
    expect(JSON.stringify(offer)).not.toContain("2099");
    expect(offer.businessFunction).toBe("http://purl.org/goodrelations/v1#LeaseOut");
    expect(offer.description).toBe("월 렌탈료 기준(약정·관리 방식에 따라 다름)");
    expect(offer.priceSpecification).toEqual({
      "@type": "UnitPriceSpecification",
      price: 29900,
      priceCurrency: "KRW",
      unitText: "월",
      unitCode: "MON",
    });
  });

  it("5. 상품 SSR: FAQPage 없음, LeaseOut/MON 탑재, 빈 siteUrl 대체 시 coway.com 없음", () => {
    const data: StoreSeoPageData = {
      type: "product",
      title: "아이콘 정수기2 | 코웨이 공식대리점",
      description: "코웨이 정수기 상세",
      canonicalPath: "/product/icon2",
      product: {
        id: "icon2",
        name: "아이콘 정수기2",
        lowestMonthlyFee: 29900,
        specsTable: [],
        terms: [36],
        careTypes: ["자가관리"],
      },
      categories: [{ name: "정수기", slug: "water", path: "/c/water" }],
    };

    const rendered = renderStorePage(SAMPLE_TEMPLATE, data, { siteUrl: "" })!;
    expect(rendered).not.toContain("FAQPage");
    expect(rendered).toContain("http://purl.org/goodrelations/v1#LeaseOut");
    expect(rendered).toContain("UnitPriceSpecification");
    expect(rendered).toContain('"unitCode":"MON"');
    expect(rendered).toContain("https://coway.cowaygoodlife.kr/product/icon2");
    expect(rendered).not.toContain("https://coway.com");
  });

  it("6. 사이트맵: 카테고리/정적 lastmod 없음, updatedAt 없는 상품 lastmod 없음", async () => {
    const sitemap = await generateStoreSitemap("");
    expect(sitemap).toContain("<loc>https://coway.cowaygoodlife.kr/</loc>");
    expect(sitemap).not.toContain("https://coway.com");

    const categoryBlock = sitemap.match(/<url>\s*<loc>[^<]*\/c\/water<\/loc>[\s\S]*?<\/url>/);
    expect(categoryBlock).not.toBeNull();
    expect(categoryBlock![0]).not.toContain("<lastmod>");

    const datedProduct = sitemap.match(/<url>\s*<loc>[^<]*\/product\/p-dated<\/loc>[\s\S]*?<\/url>/);
    expect(datedProduct).not.toBeNull();
    expect(datedProduct![0]).toContain("<lastmod>2026-10-15T09:00:00.000Z</lastmod>");

    const noDateProduct = sitemap.match(/<url>\s*<loc>[^<]*\/product\/p-no-date<\/loc>[\s\S]*?<\/url>/);
    expect(noDateProduct).not.toBeNull();
    expect(noDateProduct![0]).not.toContain("<lastmod>");

    const invalidDateProduct = sitemap.match(/<url>\s*<loc>[^<]*\/product\/p-invalid-date<\/loc>[\s\S]*?<\/url>/);
    expect(invalidDateProduct).not.toBeNull();
    expect(invalidDateProduct![0]).not.toContain("<lastmod>");
  });

  it("7. 고객 화면 금지어 '파트너스' 0건", async () => {
    const footerHtml = formatStaticBizFooter(null, "ko", {});
    expect(footerHtml).not.toContain("파트너스");

    const org = buildOrganizationJsonLd(null, "https://coway.cowaygoodlife.kr");
    expect(JSON.stringify(org)).not.toContain("파트너스");

    const sitemap = await generateStoreSitemap("");
    expect(sitemap).not.toContain("파트너스");
  });

  it("8. 사이트맵: 게시 글 0개면 /guide 없음, 게시 글 있을 때만 /guide 및 /guide/{slug} 포함", async () => {
    // 8-1. 게시 글 0개
    vi.spyOn(guidesMod, "getPublishedGuides").mockReturnValue([]);
    const emptySitemap = await generateStoreSitemap("");
    expect(emptySitemap).not.toContain("/guide");

    // 8-2. 게시 글 1개
    vi.spyOn(guidesMod, "getPublishedGuides").mockReturnValue([
      {
        slug: "guide-sample",
        title: "안내 샘플",
        description: "설명",
        published: true,
        publishedAt: "2026-10-19",
        updatedAt: "2026-10-19T10:00:00.000Z",
        author: "코웨이 공식대리점",
        reviewer: "코웨이 공식대리점",
        sources: [],
        bodyMd: "본문",
        faq: [],
        relatedCategorySlugs: [],
        relatedProductIds: [],
      },
    ]);

    const populatedSitemap = await generateStoreSitemap("https://coway.cowaygoodlife.kr");
    expect(populatedSitemap).toContain("<loc>https://coway.cowaygoodlife.kr/guide</loc>");
    expect(populatedSitemap).toContain("<loc>https://coway.cowaygoodlife.kr/guide/guide-sample</loc>");
    expect(populatedSitemap).toContain("<lastmod>2026-10-19T10:00:00.000Z</lastmod>");
  });
});

