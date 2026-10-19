// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render } from "@testing-library/react";
import { StoreHomeContent } from "./StoreHomeContent";
import { DEFAULT_HOME_LAYOUT, type HomeLayout } from "@shared/homeLayout";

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

describe("StoreHomeContent layout", () => {
  it("renders 9 sections in current default order when layout prop is not provided", () => {
    const { container } = render(<StoreHomeContent />);
    expect(getRenderedSectionIds(container)).toEqual([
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

  it("renders in custom order when layout reorders sections", () => {
    const customLayout: HomeLayout = {
      ...DEFAULT_HOME_LAYOUT,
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
    };
    const { container } = render(<StoreHomeContent layout={customLayout} />);
    expect(getRenderedSectionIds(container)).toEqual([
      "hero",
      "review",
      "best",
      "categoryShortcuts",
      "recommend",
      "productFinder",
      "video",
      "benefit",
      "quickConsult",
    ]);
  });

  it("omits sections where visible is false", () => {
    const customLayout: HomeLayout = {
      ...DEFAULT_HOME_LAYOUT,
      sections: [
        { id: "hero", visible: true },
        { id: "categoryShortcuts", visible: false },
        { id: "best", visible: true },
        { id: "recommend", visible: false },
        { id: "productFinder", visible: true },
        { id: "review", visible: false },
        { id: "video", visible: false },
        { id: "benefit", visible: true },
        { id: "quickConsult", visible: true },
      ],
    };
    const { container } = render(<StoreHomeContent layout={customLayout} />);
    expect(getRenderedSectionIds(container)).toEqual([
      "hero",
      "best",
      "productFinder",
      "benefit",
      "quickConsult",
    ]);
  });

  it("always renders quickConsult even if visible is set to false in raw layout", () => {
    const customLayout = {
      ...DEFAULT_HOME_LAYOUT,
      sections: [
        { id: "hero", visible: true },
        { id: "best", visible: true },
        { id: "quickConsult", visible: false },
      ],
    } as unknown as HomeLayout;
    const { container } = render(<StoreHomeContent layout={customLayout} />);
    const sections = getRenderedSectionIds(container);
    expect(sections).toContain("quickConsult");
  });
});
