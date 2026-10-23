// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { HomeHeroSection } from "./HomeHeroSection";

let mockBanners: any[] = [];
let mockPublished: any[] = [
  { id: "p1", name: "노블 정수기", model: "CHP-8300L", images: ["/thumb1.jpg"] },
];

vi.mock("@/lib/trpc", () => ({
  trpc: {
    store: {
      banners: {
        useQuery: () => ({
          data: mockBanners,
          isLoading: false,
          isError: false,
          refetch: vi.fn(),
        }),
      },
    },
    products: {
      published: {
        useQuery: () => ({
          data: mockPublished,
          isLoading: false,
          isError: false,
        }),
      },
    },
  },
}));

vi.mock("../StoreUiContext", () => ({
  useStoreUi: () => ({
    openConsult: vi.fn(),
  }),
}));

vi.mock("./useInViewAutoplay", () => ({
  useInViewAutoplay: () => ({
    isPlaying: true,
    togglePlay: vi.fn(),
    handleUserInteraction: vi.fn(),
  }),
}));

vi.mock("wouter", () => ({
  Link: ({ children, ...props }: any) => <a {...props}>{children}</a>,
}));

describe("PL-C7: HomeHeroSection 첫 화면 주 버튼 문구 검증", () => {
  afterEach(() => {
    cleanup();
    mockBanners = [];
    mockPublished = [
      { id: "p1", name: "노블 정수기", model: "CHP-8300L", images: ["/thumb1.jpg"] },
    ];
  });

  it("배너가 없을 때 폴백 화면의 첫 화면 주 버튼 글자가 '내 가전제품'이다", () => {
    mockBanners = [];
    render(<HomeHeroSection />);
    const primaryBtn = screen.getByRole("button", { name: "내 가전제품" });
    expect(primaryBtn).toBeDefined();
    expect(primaryBtn.textContent).toBe("내 가전제품");
  });

  it("히어로 배너가 있을 때 첫 화면 주 버튼 글자가 '내 가전제품'이다", () => {
    const futureDate = new Date(Date.now() + 86400000).toISOString();
    mockBanners = [
      {
        id: "b1",
        kind: "hero",
        title: "신규 프로모션",
        imageUrl: "/banner1.jpg",
        endAt: futureDate,
        displayOrder: 1,
      },
    ];
    render(<HomeHeroSection />);
    const primaryBtn = screen.getByRole("button", { name: "내 가전제품" });
    expect(primaryBtn).toBeDefined();
    expect(primaryBtn.textContent?.trim()).toBe("내 가전제품");
  });
});
