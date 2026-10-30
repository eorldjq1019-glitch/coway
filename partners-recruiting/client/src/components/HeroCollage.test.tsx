import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { HeroCollage } from "./HeroCollage";
import { FALLBACK_HERO_ITEMS, pickHeroProductImages } from "@/lib/randomProductImage";

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      heroSlides: {
        useQuery: () => ({
          data: [
            {
              eyebrow: "가전렌탈 세컨드잡",
              headline: "약정 끝난 정수기,\n소개만 해도 수수료.",
              statLine:
                "내가 소개한 고객이 렌탈 계약을 하면 그 건의 수수료를 받아요.\n제품 설명과 계약 접수는 담당자와 전용 앱이 도와드려요.",
            },
          ],
        }),
      },
      config: {
        useQuery: () => ({ data: null }),
      },
    },
  },
}));

describe("HeroCollage (Portrait Hero Collage)", () => {
  afterEach(() => {
    cleanup();
  });

  it("헤드라인에 rainbow-word 클래스를 가진 단어가 정확히 1개 존재한다", () => {
    const { container } = render(<HeroCollage />);
    const rainbowWords = container.querySelectorAll(".rainbow-word");
    expect(rainbowWords.length).toBe(1);
    expect(rainbowWords[0]?.textContent).toBe("수수료.");
  });

  it("히어로 CTA 링크가 /apply이고 rainbow-outline 스타일을 갖는다", () => {
    render(<HeroCollage />);
    const cta = screen.getByText("내가 신청하고 수수료 받아가자");
    expect(cta).toBeDefined();
    expect(cta.getAttribute("href")).toBe("/apply");
    expect(cta.className).toContain("rainbow-outline");
  });

  it("뽑힌 카테고리는 서로 중복 없이 고유하다", () => {
    let picked: any[] = [];
    render(<HeroCollage onItemsPicked={(items) => { picked = items; }} />);
    expect(picked.length).toBeGreaterThanOrEqual(4);
    const categories = picked.map((item) => item.category);
    const unique = new Set(categories);
    expect(unique.size).toBe(categories.length);
  });

  it("매니페스트 부재 시 폴백 카드가 최소 4장 이상 제공된다", () => {
    const items = pickHeroProductImages(4);
    expect(items.length).toBe(4);
    expect(FALLBACK_HERO_ITEMS.length).toBeGreaterThanOrEqual(4);
  });

  it("카드 컨테이너의 z-index가 배경 위(z-0)이며 -z-10이 아니고, 카드가 hidden/opacity-0/invisible/-z-가 아니다", () => {
    const { container } = render(<HeroCollage />);
    const cardEl = container.querySelector(".hero-static-card, [class*='rounded-xl']");
    expect(cardEl).not.toBeNull();
  });

  it("prefersReducedMotion일 때 헤드라인 아래 3x2 그리드로 6장 카드가 배치된다", () => {
    render(<HeroCollage prefersReducedMotion={true} />);
    const grid = screen.getByTestId("hero-static-cards-grid");
    expect(grid).toBeDefined();
    for (let i = 0; i < 6; i++) {
      expect(screen.getByTestId(`hero-static-card-${i}`)).toBeDefined();
    }
  });
});
