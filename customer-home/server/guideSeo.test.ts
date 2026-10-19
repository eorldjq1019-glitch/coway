import { describe, it, expect, vi } from "vitest";
import { renderGuideList, renderGuidePage } from "./seo/guideSeo.js";
import type { Guide } from "../shared/guides/index.js";
import * as guidesMod from "../shared/guides/index.js";

const SAMPLE_TEMPLATE = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <title>기본 타이틀</title>
</head>
<body>
  <div id="root">
    <!--store-root:start-->
    <section>기존 셸</section>
    <!--store-root:end-->
  </div>
</body>
</html>`;

describe("guideSeo 서버 렌더 검증", () => {
  const mockGuide: Guide = {
    slug: "rental-vs-buy-test",
    title: "렌탈 vs 구매 <가이드 & 혜택>",
    description: "렌탈과 구매 비교 & 분석",
    published: true,
    publishedAt: "2026-10-19",
    updatedAt: "2026-10-19T00:00:00.000Z",
    author: "코웨이 공식대리점",
    reviewer: "코웨이 공식대리점",
    sources: [
      { label: "코웨이 공식 출처", url: "https://coway.cowaygoodlife.kr/source" },
    ],
    bodyMd: `## 비교 문단\n\n정수기 렌탈은 위생적인 필터 관리가 핵심입니다.\n\n### 상세 내용\n\n초기 비용 부담 없이 정기 관리를 받습니다.`,
    faq: [
      { q: "필터 교체 주기는 언제인가요?", a: "주기적으로 코디가 방문합니다." },
    ],
    relatedCategorySlugs: ["water"],
    relatedProductIds: ["icon2"],
  };

  it("renderGuidePage: 본문 문단, FAQ, 출처, 관련 링크, 상담 링크가 봇 HTML에 렌더링됨", () => {
    const rendered = renderGuidePage(SAMPLE_TEMPLATE, mockGuide, "https://coway.cowaygoodlife.kr");
    expect(rendered).not.toBeNull();
    const html = rendered ?? "";

    expect(html).toContain("<h1>렌탈 vs 구매 &lt;가이드 &amp; 혜택&gt;</h1>");
    expect(html).toContain("정수기 렌탈은 위생적인 필터 관리가 핵심입니다.");
    expect(html).toContain("초기 비용 부담 없이 정기 관리를 받습니다.");
    expect(html).toContain("<h2>자주 묻는 질문</h2>");
    expect(html).toContain("<dt>필터 교체 주기는 언제인가요?</dt>");
    expect(html).toContain("<dd>주기적으로 코디가 방문합니다.</dd>");
    expect(html).toContain("<h2>참고자료 및 출처</h2>");
    expect(html).toContain("코웨이 공식 출처");
    expect(html).toContain("/c/water");
    expect(html).toContain("/product/icon2");
    expect(html).toContain("맞춤 렌탈 상담 신청");
  });

  it("renderGuidePage: JSON-LD 3종(Article, FAQPage, BreadcrumbList) 생성 및 유효 JSON 검증", () => {
    const rendered = renderGuidePage(SAMPLE_TEMPLATE, mockGuide, "https://coway.cowaygoodlife.kr");
    expect(rendered).not.toBeNull();
    const html = rendered ?? "";

    const scripts = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g) ?? [];
    expect(scripts.length).toBe(3);

    const parsed = scripts.map((s) => {
      const json = s.replace(/<script type="application\/ld\+json">/, "").replace(/<\/script>/, "");
      return JSON.parse(json);
    });

    const articleLd = parsed.find((p) => p["@type"] === "Article");
    expect(articleLd).toBeDefined();
    expect(articleLd?.headline).toBe(mockGuide.title);
    expect(articleLd?.author?.name).toBe("코웨이 공식대리점");
    expect(articleLd?.publisher?.name).toBe("코웨이 공식대리점");

    const breadcrumbLd = parsed.find((p) => p["@type"] === "BreadcrumbList");
    expect(breadcrumbLd).toBeDefined();
    expect(breadcrumbLd?.itemListElement?.length).toBe(3);

    const faqLd = parsed.find((p) => p["@type"] === "FAQPage");
    expect(faqLd).toBeDefined();
    expect(faqLd?.mainEntity?.length).toBe(1);
    expect(faqLd?.mainEntity?.[0]?.name).toBe("필터 교체 주기는 언제인가요?");
  });

  it("renderGuidePage: 제목 및 본문 XSS/HTML 특수문자 이스케이프", () => {
    const xssGuide: Guide = {
      ...mockGuide,
      title: `<script>alert("xss")</script>`,
      bodyMd: `<script>alert("body")</script>\n\n일반 내용`,
    };
    const rendered = renderGuidePage(SAMPLE_TEMPLATE, xssGuide, "https://coway.cowaygoodlife.kr");
    expect(rendered).not.toBeNull();
    const html = rendered ?? "";
    expect(html).not.toContain("<script>alert(\"xss\")</script>");
    expect(html).not.toContain("<script>alert(\"body\")</script>");
    expect(html).toContain("&lt;script&gt;");
  });

  const mockDraftGuide: Guide = {
    ...mockGuide,
    slug: "draft-guide-test",
    title: "미게시 초안 가이드",
    published: false,
  };

  it("renderGuideList: 게시 글 목록이 정상 렌더링되고 BreadcrumbList 포함", () => {
    vi.spyOn(guidesMod, "getPublishedGuides").mockReturnValue([mockGuide]);

    const rendered = renderGuideList(SAMPLE_TEMPLATE, "https://coway.cowaygoodlife.kr");
    expect(rendered).not.toBeNull();
    const html = rendered ?? "";

    expect(html).toContain("<h1>렌탈 안내</h1>");
    expect(html).toContain("/guide/rental-vs-buy-test");
    expect(html).toContain("렌탈 vs 구매 &lt;가이드 &amp; 혜택&gt;");
    expect(html).toContain("BreadcrumbList");
  });

  it("renderGuideList: 게시 글 0개일 때 안내 목록 항목이 비어있음", () => {
    vi.spyOn(guidesMod, "getPublishedGuides").mockReturnValue([]);

    const rendered = renderGuideList(SAMPLE_TEMPLATE, "https://coway.cowaygoodlife.kr");
    expect(rendered).not.toBeNull();
    const html = rendered ?? "";

    expect(html).toContain("<h1>렌탈 안내</h1>");
    expect(html).not.toContain("/guide/rental-vs-buy-test");
    expect(html).not.toContain("draft-guide-test");
  });

  it("renderGuideList: 목록 소개 문구 및 메타 설명에 '구매' 단어가 없음", () => {
    vi.spyOn(guidesMod, "getPublishedGuides").mockReturnValue([]);

    const rendered = renderGuideList(SAMPLE_TEMPLATE, "https://coway.cowaygoodlife.kr");
    expect(rendered).not.toBeNull();
    const html = rendered ?? "";

    expect(html).toContain("정수기 렌탈을 고르기 전에 알아 두면 좋은 기본, 비용, 관리 방식을 정리했습니다.");
    expect(html).toContain("<meta name=\"description\" content=\"정수기 렌탈을 고르기 전에 알아 두면 좋은 기본, 비용, 관리 방식을 정리했습니다.\">");
    expect(html).not.toContain("구매");
  });

  it("초안(published: false)은 게시 목록 필터에서 제외됨", () => {
    const list = [mockGuide, mockDraftGuide].filter((g) => g.published);
    expect(list).toEqual([mockGuide]);
    expect(list.some((g) => !g.published)).toBe(false);
  });

  it("renderGuidePage: 출처 url이 비었거나 https://가 아니면 a 태그 없이 글자만 렌더링", () => {
    const guideWithNoUrl: Guide = {
      ...mockGuide,
      sources: [
        { label: "한국소비자원", url: "" },
        { label: "먹는물관리법", url: "http://insecure.example.com" },
        { label: "코웨이 공식 출처", url: "https://coway.cowaygoodlife.kr/source" },
      ],
    };
    const rendered = renderGuidePage(SAMPLE_TEMPLATE, guideWithNoUrl, "https://coway.cowaygoodlife.kr");
    expect(rendered).not.toBeNull();
    const html = rendered ?? "";
    expect(html).toContain("<li>한국소비자원</li>");
    expect(html).toContain("<li>먹는물관리법</li>");
    expect(html).toContain("<li><a href=\"https://coway.cowaygoodlife.kr/source\" target=\"_blank\" rel=\"noopener noreferrer\">코웨이 공식 출처</a></li>");
    expect(html).not.toContain("href=\"\"");
    expect(html).not.toContain("insecure.example.com");
  });
});

