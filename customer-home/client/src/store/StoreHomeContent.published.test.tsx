// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render } from "@testing-library/react";
import { StoreHomeContent } from "./StoreHomeContent";
import { normalizeHomeLayout, type HomeLayout } from "@shared/homeLayout";

const { mockUseQuery } = vi.hoisted(() => ({
  mockUseQuery: vi.fn(),
}));

vi.mock("../lib/trpc.js", () => ({
  trpc: {
    homeLayout: {
      published: {
        useQuery: (...args: any[]) => mockUseQuery(...args),
      },
    },
  },
}));

vi.mock("@trpc/react-query/shared", async () => {
  const React = await import("react");
  return {
    TRPCContext: React.createContext({ dummy: true }),
  };
});

vi.mock("./sections/HomeHeroSection", () => ({
  HomeHeroSection: () => <div data-section="hero" />,
}));
vi.mock("./sections/HomeCategoryShortcuts", () => ({
  HomeCategoryShortcuts: () => <div data-section="categoryShortcuts" />,
}));
vi.mock("./sections/HomeBestSection", () => ({
  HomeBestSection: () => <div data-section="best" />,
}));
vi.mock("./sections/HomeRecommendSection", () => ({
  HomeRecommendSection: () => <div data-section="recommend" />,
}));
vi.mock("./sections/HomeProductFinder", () => ({
  HomeProductFinder: () => <div data-section="productFinder" />,
}));
vi.mock("./sections/HomeReviewSection", () => ({
  HomeReviewSection: () => <div data-section="review" />,
}));
vi.mock("./sections/HomeVideoSection", () => ({
  HomeVideoSection: () => <div data-section="video" />,
}));
vi.mock("./sections/HomeBenefitSection", () => ({
  HomeBenefitSection: () => <div data-section="benefit" />,
}));
vi.mock("./sections/HomeQuickConsult", () => ({
  HomeQuickConsult: () => <div data-section="quickConsult" />,
}));
vi.mock("./sections/Reveal", () => ({
  Reveal: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

function getRenderedSectionIds(container: HTMLElement): (string | null)[] {
  return Array.from(container.querySelectorAll("[data-section]")).map((el) =>
    el.getAttribute("data-section")
  );
}

describe("StoreHomeContent.published 쿼리 연동 및 렌더링", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("1. 쿼리 응답 순서로 섹션 렌더", () => {
    const publishedLayout = normalizeHomeLayout({
      sections: [
        { id: "hero", visible: true },
        { id: "review", visible: true },
        { id: "best", visible: true },
        { id: "categoryShortcuts", visible: true },
        { id: "recommend", visible: true },
        { id: "productFinder", visible: true },
        { id: "video", visible: true },
        { id: "benefit", visible: true },
        { id: "quickConsult", visible: true },
      ],
    });

    mockUseQuery.mockReturnValue({
      data: { layout: publishedLayout, revisionId: "rev-123" },
      isLoading: false,
    });

    const { container } = render(<StoreHomeContent />);
    const rendered = getRenderedSectionIds(container);

    expect(rendered[0]).toBe("hero");
    expect(rendered[1]).toBe("review");
    expect(rendered[2]).toBe("best");
    expect(mockUseQuery).toHaveBeenCalledWith(undefined, expect.objectContaining({
      staleTime: 30_000,
      refetchOnWindowFocus: true,
      enabled: true,
    }));
  });

  it("2. 로딩 중에는 기본 순서로 깜빡임 없이 렌더", () => {
    mockUseQuery.mockReturnValue({
      data: undefined,
      isLoading: true,
    });

    const { container } = render(<StoreHomeContent />);
    const rendered = getRenderedSectionIds(container);

    expect(rendered).toEqual([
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

  it("3. layout prop 이 있으면 쿼리 비활성화 (enabled: false)", () => {
    mockUseQuery.mockReturnValue({
      data: undefined,
      isLoading: false,
    });

    const customPropLayout: HomeLayout = normalizeHomeLayout({
      sections: [
        { id: "hero", visible: true },
        { id: "video", visible: true },
        { id: "categoryShortcuts", visible: true },
        { id: "best", visible: true },
        { id: "recommend", visible: true },
        { id: "productFinder", visible: true },
        { id: "review", visible: true },
        { id: "benefit", visible: true },
        { id: "quickConsult", visible: true },
      ],
    });

    const { container } = render(<StoreHomeContent layout={customPropLayout} />);
    const rendered = getRenderedSectionIds(container);

    expect(rendered[0]).toBe("hero");
    expect(rendered[1]).toBe("video");
    expect(mockUseQuery).toHaveBeenCalledWith(undefined, expect.objectContaining({
      enabled: false,
    }));
  });
});
