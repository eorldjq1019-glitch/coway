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
              eyebrow: "코웨이 공식 세컨드잡 모집",
              headline: "상담만 연결해도 쌓이는 수수료",
              statLine: "초기 비용 0원, 자유로운 일정으로 시작하는 프리랜서 세컨드잡 회원",
            },
          ],
        }),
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
    expect(rainbowWords[0]?.textContent).toBe("수수료");
  });

  it("히어로 CTA 링크가 /apply이고 rainbow-outline 스타일을 갖는다", () => {
    render(<HeroCollage />);
    const cta = screen.getByText("신청하기");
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
    const fallbackPicks = pickHeroProductImages(4, { skipSessionStorage: true });
    expect(fallbackPicks.length).toBe(4);
    expect(FALLBACK_HERO_ITEMS.length).toBeGreaterThanOrEqual(4);
    const { container } = render(<HeroCollage />);
    const images = container.querySelectorAll("img[alt]");
    expect(images.length).toBeGreaterThanOrEqual(4);
  });

  it("카드 컨테이너의 z-index가 배경 위(z-0)이며 -z-10이 아니고, 카드가 hidden/opacity-0/invisible/-z-가 아니다", () => {
    const { container } = render(<HeroCollage />);
    const cardContainer = container.querySelector(".select-none");
    expect(cardContainer).not.toBeNull();
    expect(cardContainer?.className).toContain("z-0");
    expect(cardContainer?.className).not.toContain("-z-10");

    const cards = cardContainer?.querySelectorAll("div.hero-static-card, div.rounded-xl") ?? [];
    expect(cards.length).toBeGreaterThanOrEqual(4);
    for (let i = 0; i < Math.min(4, cards.length); i++) {
      const card = cards[i] as HTMLElement;
      expect(card.className).not.toContain("hidden");
      expect(card.className).not.toContain("opacity-0");
      expect(card.className).not.toContain("invisible");
      expect(card.className).not.toMatch(/-z-/);
    }
  });

  it("prefersReducedMotion일 때 헤드라인 아래 3x2 그리드로 6장 카드가 배치된다", () => {
    const { container } = render(<HeroCollage prefersReducedMotion={true} />);
    const grid = container.querySelector("[data-testid='hero-static-cards-grid']");
    expect(grid).not.toBeNull();
    expect(grid?.className).toContain("grid-cols-3");

    const staticCards = grid?.querySelectorAll(".hero-static-card");
    expect(staticCards?.length).toBe(6);
  });
});
