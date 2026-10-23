// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ProductDetailImages } from "./product/ProductDetailImages";
import { ProductGallery } from "./product/ProductGallery";
import { HomeHeroSection } from "./sections/HomeHeroSection";
import { StoreReviewSection, formatReviewDate } from "./StoreReviewSection";
import { HomeReviewSection } from "./sections/HomeReviewSection";
import { StoreBreadcrumb, findDeepestCategoryForProduct, productBreadcrumbItems } from "./StoreBreadcrumb";
import type { StoreCategoryNode } from "@shared/storeTypes";

let mockBanners: any[] = [];
let mockPublishedProducts: any[] = [];
let mockReviews: any[] = [];
let mockReviewSummary: any = { count: 0, avg: 0 };

beforeAll(() => {
  window.matchMedia = window.matchMedia || vi.fn().mockImplementation((query) => ({
    matches: false, media: query, onchange: null, addListener: vi.fn(), removeListener: vi.fn(),
    addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
  }));
});

vi.mock("@/lib/trpc", () => ({
  trpc: {
    store: {
      banners: { useQuery: () => ({ data: mockBanners, isLoading: false, isError: false, refetch: vi.fn() }) },
      reviews: { useQuery: () => ({ data: { items: mockReviews }, isLoading: false, isError: false }) },
      reviewSummary: { useQuery: () => ({ data: mockReviewSummary, isLoading: false, isError: false }) },
      categories: { useQuery: () => ({ data: [], isLoading: false, isError: false }) },
    },
    products: { published: { useQuery: () => ({ data: mockPublishedProducts, isLoading: false }) } },
  },
}));

vi.mock("./StoreUiContext", () => ({
  useStoreUi: () => ({ openConsult: vi.fn(), addToCart: vi.fn(), openCart: vi.fn() }),
}));

afterEach(() => {
  cleanup();
  mockBanners = [];
  mockPublishedProducts = [];
  mockReviews = [];
});

describe("PL-C8: storeA11y.c8.test", () => {
  it("상세 이미지 alt 비어 있지 않음 (제품명 유/무 분기)", () => {
    const { container, rerender } = render(
      <ProductDetailImages productName="아이콘 정수기" detailImages={["https://cdn.example.com/1.png", "https://cdn.example.com/2.png"]} />
    );
    const imgs = container.querySelectorAll("img");
    expect(imgs.length).toBeGreaterThan(0);
    expect(imgs[0].getAttribute("alt")).toBe("아이콘 정수기 상세 이미지 1");
    expect(imgs[1].getAttribute("alt")).toBe("아이콘 정수기 상세 이미지 2");

    rerender(<ProductDetailImages detailImages={["https://cdn.example.com/1.png"]} />);
    const imgsNoName = container.querySelectorAll("img");
    expect(imgsNoName[0].getAttribute("alt")).toBe("상세 이미지 1");
  });

  it("배너 title '' 또는 '   ' 이면 alt·aria-label '프로모션 배너'", () => {
    mockBanners = [
      { id: "b1", kind: "hero", title: "", imageUrl: "https://cdn.example.com/1.jpg", linkUrl: "/p1" },
      { id: "b2", kind: "hero", title: "   ", imageUrl: "https://cdn.example.com/2.jpg", linkUrl: "/p2" },
    ];
    const { container } = render(<HomeHeroSection />);
    const linkEl = container.querySelector('a[href="/p1"]');
    expect(linkEl?.getAttribute("aria-label")).toBe("프로모션 배너");
    expect(linkEl?.querySelector("img")?.getAttribute("alt")).toBe("프로모션 배너");
    expect(container.querySelector('a[href="/p2"]')?.getAttribute("aria-label")).toBe("프로모션 배너");
  });

  it("썸네일 aria-label 한국어 (영문 제거 확인)", () => {
    const mockProduct = {
      id: "p1", name: "테스트", imageUrl: "https://cdn.example.com/t1.jpg",
      variants: [{ id: "v1", imageUrl: "https://cdn.example.com/t1.jpg" }, { id: "v2", imageUrl: "https://cdn.example.com/t2.jpg" }],
    };
    const { container } = render(<ProductGallery product={mockProduct as any} />);
    const buttons = container.querySelectorAll('button[aria-label^="썸네일"]');
    expect(buttons.length).toBe(2);
    expect(buttons[0].getAttribute("aria-label")).toBe("썸네일 1");
    expect(buttons[1].getAttribute("aria-label")).toBe("썸네일 2");
    expect(container.querySelector('[aria-label^="Thumbnail"]')).toBeNull();
  });

  it("createdAt epoch·'bad' → 작성 시기 미표시, 정상 날짜는 YYYY.MM (KST 기준)", () => {
    expect(formatReviewDate(null)).toBeNull();
    expect(formatReviewDate(undefined)).toBeNull();
    expect(formatReviewDate("")).toBeNull();
    expect(formatReviewDate("bad")).toBeNull();
    expect(formatReviewDate("1970-01-01T00:00:00.000Z")).toBeNull();
    expect(formatReviewDate(new Date(0))).toBeNull();
    expect(formatReviewDate("2026-03-15T00:00:00.000Z")).toBe("2026.03");
    expect(formatReviewDate("2026-04-30T23:00:00.000Z")).toBe("2026.05");
  });

  it("자체 후기 vs coway.com 후기: 안내 문구·작성 시기 및 기존 출처 배지 분기", () => {
    const reviews = [
      { id: "r1", authorMasked: "김*수", rating: 5, body: "만족", source: "own", createdAt: "2026-02-10T10:00:00.000Z", imageUrl: "https://cdn.example.com/1.jpg", productCategory: "정수기" },
      { id: "r2", authorMasked: "이*진", rating: 4, body: "공식", source: "coway.com", sourceUrl: "https://coway.com/1", createdAt: "1970-01-01T00:00:00.000Z", productCategory: "공기청정기" },
    ];
    const { container } = render(<StoreReviewSection reviews={reviews as any} />);
    expect(container.textContent).toContain("고객 작성 후기 · 관리자 확인 후 게시");
    expect(container.textContent).toContain("2026.02");
    expect(container.querySelector('img[src="https://cdn.example.com/1.jpg"]')?.getAttribute("alt")).toBe("정수기 후기 사진");
    expect(container.textContent).toContain("출처: 코웨이 공식몰");
    expect(container.textContent).not.toContain("1970");
  });

  it("홈 후기 카드에도 안내 문구·작성 시기 적용 확인", () => {
    mockReviews = [{ id: "rh1", authorMasked: "박*호", rating: 5, body: "홈", source: "own", createdAt: "2026-05-20T12:00:00.000Z" }];
    const { container } = render(<HomeReviewSection />);
    expect(container.textContent).toContain("고객 작성 후기 · 관리자 확인 후 게시");
    expect(container.textContent).toContain("2026.05");
  });

  it("하위·상위 카테고리 둘 다에 속한 제품 → 브레드크럼은 하위 노드 선택", () => {
    const tree: StoreCategoryNode[] = [{
      id: "cat-root", name: "정수기", slug: "water-purifier", parentId: null, order: 1, visible: true,
      productCategories: [], includeProductIds: [], excludeProductIds: [], productIds: ["p1", "p2"],
      children: [{
        id: "cat-child", name: "얼음정수기", slug: "ice-water", parentId: "cat-root", order: 1, visible: true,
        productCategories: [], includeProductIds: [], excludeProductIds: [], productIds: ["p1"], children: [],
      }],
    }];
    const matchP1 = findDeepestCategoryForProduct(tree, "p1");
    expect(matchP1?.name).toBe("얼음정수기");
    expect(matchP1?.slug).toBe("ice-water");
    expect(findDeepestCategoryForProduct(tree, "p2")?.name).toBe("정수기");
    expect(findDeepestCategoryForProduct(tree, "p999")).toBeNull();

    const items = productBreadcrumbItems("아이콘 얼음정수기", matchP1);
    expect(items).toEqual([{ label: "홈", href: "/" }, { label: "얼음정수기", href: "/c/ice-water" }, { label: "아이콘 얼음정수기" }]);
  });

  it("브레드크럼 nav aria-label='현재 위치' 및 링크 렌더링", () => {
    const items = [{ label: "홈", href: "/" }, { label: "공기청정기", href: "/c/air-purifier" }, { label: "노블 공기청정기" }];
    const { container } = render(<StoreBreadcrumb items={items} />);
    const nav = container.querySelector("nav");
    expect(nav?.getAttribute("aria-label")).toBe("현재 위치");
    const links = container.querySelectorAll("a");
    expect(links.length).toBe(2);
    expect(links[0].getAttribute("href")).toBe("/");
    expect(links[1].getAttribute("href")).toBe("/c/air-purifier");
    expect(container.querySelector("span.text-foreground")?.textContent).toBe("노블 공기청정기");
  });
});
