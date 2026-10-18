import { describe, it, expect } from "vitest";
import { renderStorePage, escapeHtml } from "./seo/storeSeoRender.js";
import { type StoreSeoPageData, computeLowestMonthlyFee } from "./seo/storeSeoData.js";

const SAMPLE_TEMPLATE = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <title>기존 제목</title>
  <meta name="description" content="기존 설명">
  <link rel="canonical" href="https://coway.com/old">
  <meta property="og:title" content="기존 og">
  <meta name="twitter:title" content="기존 twitter">
  <script type="application/ld+json">{"@type":"Organization","name":"old"}</script>
  <script type="application/ld+json">{"@type":"WebSite","name":"old"}</script>
</head>
<body>
  <header>상단 헤더 보존</header>
  <div id="root">
    <!--store-root:start-->
    <section id="static-shell">
      <h1>기존 셸 h1</h1>
      <p>기존 셸 내용</p>
    </section>
    <!--store-root:end-->
  </div>
  <footer>하단 푸터 보존</footer>
</body>
</html>`;

describe("renderStorePage (순수 렌더러)", () => {
  const commonCategories = [
    { name: "정수기", slug: "water", path: "/c/water" },
    { name: "공기청정기", slug: "air", path: "/c/air" },
  ];

  it("상세 페이지: title, description, canonical 치환 및 중복 메타 0건", () => {
    const data: StoreSeoPageData = {
      type: "product",
      title: "아이콘 정수기2 | 코웨이 공식대리점",
      description: "코웨이 아이콘 정수기2 월 렌탈료 및 스펙 안내.",
      canonicalPath: "/product/icon2",
      product: {
        id: "icon2",
        name: "아이콘 정수기2",
        model: "CHP-7211N",
        category: "정수기",
        lowestMonthlyFee: 29900,
        specsTable: [{ label: "크기", value: "폭 18cm" }],
        terms: [36, 60],
        careTypes: ["방문관리", "자가관리"],
      },
      categories: commonCategories,
    };

    const rendered = renderStorePage(SAMPLE_TEMPLATE, data, { siteUrl: "https://coway.example.com" });
    expect(rendered).not.toBeNull();
    const html = rendered!;

    // title, description, canonical 치환 검증
    expect(html).toContain("<title>아이콘 정수기2 | 코웨이 공식대리점</title>");
    expect(html).toContain('<meta name="description" content="코웨이 아이콘 정수기2 월 렌탈료 및 스펙 안내.">');
    expect(html).toContain('<link rel="canonical" href="https://coway.example.com/product/icon2">');

    // 중복 meta 검사 (동일 태그 중복 0건)
    const titleMatches = html.match(/<title\b[^>]*>/gi) || [];
    expect(titleMatches.length).toBe(1);

    const descMatches = html.match(/<meta\s+name=["']description["'][^>]*>/gi) || [];
    expect(descMatches.length).toBe(1);

    const canonicalMatches = html.match(/<link\s+rel=["']canonical["'][^>]*>/gi) || [];
    expect(canonicalMatches.length).toBe(1);

    const ogTitleMatches = html.match(/<meta\s+property=["']og:title["'][^>]*>/gi) || [];
    expect(ogTitleMatches.length).toBe(1);

    // h1 정확히 1개
    const h1Matches = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/gi) || [];
    expect(h1Matches.length).toBe(1);
    expect(h1Matches[0]).toContain("아이콘 정수기2");

    // 마커 밖 내용 보존
    expect(html).toContain("<header>상단 헤더 보존</header>");
    expect(html).toContain("<footer>하단 푸터 보존</footer>");
  });

  it("JSON-LD: Organization 보존, WebSite 제거 후 Product 1개, BreadcrumbList 1개 생성 (FAQPage 삭제)", () => {
    const data: StoreSeoPageData = {
      type: "product",
      title: "노블 인덕션 | 코웨이 공식대리점",
      description: "노블 인덕션 스펙 안내",
      canonicalPath: "/product/noble-induction",
      product: {
        id: "noble-induction",
        name: "노블 인덕션",
        category: "인덕션",
        lowestMonthlyFee: 31900,
        specsTable: [],
        terms: [36],
        careTypes: ["자가관리"],
      },
      categories: commonCategories,
    };

    const rendered = renderStorePage(SAMPLE_TEMPLATE, data, { siteUrl: "https://coway.com" })!;
    const scripts = rendered.match(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];

    // 기존 Organization 보존 + Product + BreadcrumbList = 총 3개
    expect(scripts.length).toBe(3);

    const types = scripts.map((s) => {
      const content = s.replace(/<script\b[^>]*>|<\/script>/gi, "");
      const json = JSON.parse(content);
      return json["@type"];
    });

    expect(types).toContain("BreadcrumbList");
    expect(types).toContain("Product");
    expect(types).toContain("Organization");
    expect(types).not.toContain("FAQPage");
  });

  it("가격 null 이면 offers 가 JSON-LD 에서 생략되고 안내 문구로 대체된다", () => {
    const data: StoreSeoPageData = {
      type: "product",
      title: "가격 미정 모델 | 코웨이 공식대리점",
      description: "상세 안내",
      canonicalPath: "/product/p-no-price",
      product: {
        id: "p-no-price",
        name: "가격 미정 모델",
        lowestMonthlyFee: null,
        specsTable: [],
        terms: [],
        careTypes: [],
      },
      categories: commonCategories,
    };

    const rendered = renderStorePage(SAMPLE_TEMPLATE, data, { siteUrl: "https://coway.com" })!;
    expect(rendered).not.toContain("AggregateOffer");
    expect(rendered).toContain("월 렌탈료는 약정·관리 방식에 따라 다릅니다.");
  });

  it("XSS 및 <script> 태그 이스케이프 검증", () => {
    const data: StoreSeoPageData = {
      type: "product",
      title: '<script>alert("title")</script>',
      description: '<script>alert("desc")</script>',
      canonicalPath: "/product/xss",
      product: {
        id: "xss",
        name: '<script>alert("name")</script>',
        lowestMonthlyFee: 10000,
        specsTable: [{ label: "<b>스펙</b>", value: "<script>hack</script>" }],
        terms: [36],
        careTypes: [],
      },
      categories: commonCategories,
    };

    const rendered = renderStorePage(SAMPLE_TEMPLATE, data, { siteUrl: "https://coway.com" })!;
    expect(rendered).not.toContain('<script>alert("name")</script>');
    expect(rendered).toContain("&lt;script&gt;alert(&quot;name&quot;)&lt;/script&gt;");
    expect(rendered).toContain("\\u003cscript\\u003e");
  });

  it("마커 없는 템플릿은 null 을 반환한다", () => {
    const invalidTemplate = "<html><head><title>No Markers</title></head><body>No Marker Content</body></html>";
    const data: StoreSeoPageData = {
      type: "home",
      title: "홈",
      description: "설명",
      canonicalPath: "/",
      categories: commonCategories,
    };
    const res = renderStorePage(invalidTemplate, data, { siteUrl: "https://coway.com" });
    expect(res).toBeNull();
  });

  it("고객에게 노출되는 문구 및 메타에 금지어(파트너스·공식파트너) 0건", () => {
    const data: StoreSeoPageData = {
      type: "product",
      title: "코웨이 공식대리점 아이콘 정수기2",
      description: "코웨이 정수기 렌탈 상세 정보",
      canonicalPath: "/product/icon2",
      product: {
        id: "icon2",
        name: "아이콘 정수기2",
        lowestMonthlyFee: 29900,
        specsTable: [{ label: "용량", value: "직수형" }],
        terms: [60],
        careTypes: ["방문관리"],
      },
      categories: commonCategories,
    };

    const rendered = renderStorePage(SAMPLE_TEMPLATE, data, { siteUrl: "https://coway.com" })!;
    expect(rendered).not.toContain("파트너스");
    expect(rendered).not.toContain("공식파트너");
  });

  it("PRA1: 가격 고지 정보(priceDisclosure)가 있는 상품 렌더 시 .seo-price 및 JSON-LD Offer 에 약정·관리·총액·기준일 반영", () => {
    const data: StoreSeoPageData = {
      type: "product",
      title: "아이콘 정수기2 | 코웨이 공식대리점",
      description: "코웨이 아이콘 정수기2 월 렌탈료 29,900원부터 (60개월·방문관리 기준 · 총 1,794,000원 · 2026.10.18 기준).",
      canonicalPath: "/product/icon2",
      product: {
        id: "icon2",
        name: "아이콘 정수기2",
        lowestMonthlyFee: 29900,
        specsTable: [],
        terms: [60],
        careTypes: ["방문관리"],
        priceDisclosure: {
          monthlyFee: 29900,
          termMonths: 60,
          careType: "visit",
          totalRental: 1794000,
          asOf: "2026.10.18",
        },
      },
      categories: commonCategories,
    };
    const rendered = renderStorePage(SAMPLE_TEMPLATE, data, { siteUrl: "https://coway.com" })!;
    expect(rendered).toContain("월 렌탈료 29,900원부터 (60개월·방문관리 기준 · 총 1,794,000원 · 2026.10.18 기준)");
    expect(rendered).toContain('"description":"60개월·방문관리 기준 · 총 1,794,000원 · 2026.10.18 기준"');
    expect(rendered).not.toMatch(/(^|[^\d,])0원부터/);
  });

  it("PRA1: computeLowestMonthlyFee 는 0원 셀을 제외하고 0원 초과 최저가를 계산하여 0원부터 노출 방지", () => {
    const productWithZero = {
      id: "p-zero",
      priceTable: {
        cells: {
          "general:60:visit": { monthlyFee: 0 },
          "general:60:self": { monthlyFee: 25900 },
          "general:36:visit": { monthlyFee: 31900 },
        },
      },
    };
    const lowest = computeLowestMonthlyFee(productWithZero);
    expect(lowest).toBe(25900);
    expect(lowest).not.toBe(0);
  });
});
