import React from "react";
(globalThis as unknown as { React: typeof React }).React = React;
import { renderToString } from "react-dom/server";
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Guide } from "@shared/guides/index";

let mockRouteParams: { slug?: string } | null = null;
let mockPublishedGuides: Guide[] = [];
let mockPublishedGuide: Guide | null = null;

vi.mock("wouter", () => ({
  useRoute: (pattern: string) => {
    if (pattern === "/guide/:slug") {
      return [Boolean(mockRouteParams?.slug), mockRouteParams];
    }
    return [true, {}];
  },
  Link: ({ children, href, className }: { children: React.ReactNode; href: string; className?: string }) => (
    <a href={href} className={className}>{children}</a>
  ),
}));

vi.mock("../StoreLayout", () => ({
  StoreLayout: ({ children }: { children: React.ReactNode }) => <div data-testid="store-layout">{children}</div>,
}));

vi.mock("../StoreNotFound", () => ({
  StoreNotFound: () => <div data-testid="store-not-found">404 Not Found</div>,
}));

vi.mock("../StoreUiContext", () => ({
  useStoreUi: () => ({ openConsult: vi.fn() }),
}));

vi.mock("../useStoreTitle", () => ({
  useStoreTitle: vi.fn(),
}));

vi.mock("@shared/guides/index", () => ({
  getPublishedGuides: () => mockPublishedGuides,
  getPublishedGuide: (slug: string) => (mockPublishedGuide?.slug === slug ? mockPublishedGuide : null),
}));

import { StoreGuide } from "./StoreGuide";
import { GUIDE_TEXT } from "../guideTexts";

describe("StoreGuide 컴포넌트 렌더 검증", () => {
  const publishedSample: Guide = {
    slug: "rental-vs-buy",
    title: "렌탈과 구매 차이점 비교 가이드",
    description: "환경가전 렌탈과 일시불 구매 상세 비교",
    published: true,
    publishedAt: "2026-10-19",
    updatedAt: "2026-10-19T00:00:00.000Z",
    author: "코웨이 공식대리점",
    reviewer: "코웨이 공식대리점",
    sources: [{ label: "공식 안내", url: "https://coway.cowaygoodlife.kr" }],
    bodyMd: "## 비교 핵심\n\n렌탈 이용 시 정기적인 필터 교체가 제공됩니다.",
    faq: [{ q: "필터 교체는 무료인가요?", a: "네, 무상 관리됩니다." }],
    relatedCategorySlugs: ["water"],
    relatedProductIds: ["icon2"],
  };

  const draftSample: Guide = {
    ...publishedSample,
    slug: "draft-guide",
    title: "미게시 초안 가이드",
    published: false,
  };

  beforeEach(() => {
    mockRouteParams = null;
    mockPublishedGuides = [];
    mockPublishedGuide = null;
  });

  it("게시 글 상세: 게시된 글 요청 시 제목, 본문, FAQ, 출처, 상담 버튼 렌더", () => {
    mockRouteParams = { slug: "rental-vs-buy" };
    mockPublishedGuide = publishedSample;
    mockPublishedGuides = [publishedSample];

    const html = renderToString(<StoreGuide />);
    expect(html).toContain("렌탈과 구매 차이점 비교 가이드");
    expect(html).toContain("비교 핵심");
    expect(html).toContain("필터 교체는 무료인가요?");
    expect(html).toContain("공식 안내");
    expect(html).not.toContain("data-testid=\"store-not-found\"");
  });

  it("게시 전 글 또는 없는 slug: 404 화면 렌더", () => {
    mockRouteParams = { slug: draftSample.slug };
    mockPublishedGuide = null; // 게시 전(published: false)이므로 null 반환

    const html = renderToString(<StoreGuide />);
    expect(html).toContain("data-testid=\"store-not-found\"");
    expect(html).not.toContain("비교 핵심");
    expect(html).not.toContain("미게시 초안 가이드");
  });

  it("목록 페이지: 게시 글 0개일 때 404 화면 렌더", () => {
    mockRouteParams = {};
    mockPublishedGuides = [];

    const html = renderToString(<StoreGuide />);
    expect(html).toContain("data-testid=\"store-not-found\"");
  });

  it("목록 페이지: 게시 글이 있을 때 목록 카드 및 링크 렌더", () => {
    mockRouteParams = {};
    mockPublishedGuides = [publishedSample];

    const html = renderToString(<StoreGuide />);
    expect(html).not.toContain("data-testid=\"store-not-found\"");
    expect(html).toContain("href=\"/guide/rental-vs-buy\"");
    expect(html).toContain("렌탈과 구매 차이점 비교 가이드");
  });

  it("출처 url이 비었거나 https://가 아니면 a 태그 없이 글자만 렌더", () => {
    mockRouteParams = { slug: "rental-vs-buy" };
    mockPublishedGuide = {
      ...publishedSample,
      sources: [
        { label: "한국소비자원", url: "" },
        { label: "공식 사이트", url: "https://coway.cowaygoodlife.kr" },
      ],
    };
    mockPublishedGuides = [mockPublishedGuide];

    const html = renderToString(<StoreGuide />);
    expect(html).toContain("<span>한국소비자원</span>");
    expect(html).toContain("<a href=\"https://coway.cowaygoodlife.kr\"");
    expect(html).not.toContain("<a href=\"\"");
  });

  it("본문 래퍼: prose 클래스 없이 [&_h2]:text-lg 임의 변형 서식 포함", () => {
    mockRouteParams = { slug: "rental-vs-buy" };
    mockPublishedGuide = publishedSample;
    mockPublishedGuides = [publishedSample];

    const html = renderToString(<StoreGuide />);
    expect(html).not.toContain("prose");
    expect(html).toContain("[&amp;_h2]:text-lg");
    expect(html.replace(/&amp;/g, "&")).toContain("[&_h2]:text-lg");
  });

  it("목록 소개 문구: GUIDE_TEXT.listDescription 및 렌더 결과에 '구매' 단어가 없음", () => {
    mockRouteParams = {};
    mockPublishedGuides = [publishedSample];

    const html = renderToString(<StoreGuide />);
    expect(GUIDE_TEXT.listDescription).toBe("정수기 렌탈을 고르기 전에 알아 두면 좋은 기본, 비용, 관리 방식을 정리했습니다.");
    expect(GUIDE_TEXT.listDescription).not.toContain("구매");
    expect(html).toContain("정수기 렌탈을 고르기 전에 알아 두면 좋은 기본, 비용, 관리 방식을 정리했습니다.");
  });
});
