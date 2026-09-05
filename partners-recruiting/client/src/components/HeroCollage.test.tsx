import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { HeroCollage } from "./HeroCollage";

// Mock trpc
vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      heroSlides: {
        useQuery: () => ({
          data: [
            {
              eyebrow: "코웨이 공식 세일즈 파트너 모집",
              headline: "상담만 연결해도 쌓이는 수수료",
              statLine: "초기 비용 0원, 자유로운 일정으로 시작하는 프리랜서 파트너",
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
    expect(rainbowWords[0]!.textContent).toBe("수수료");
  });

  it("히어로 CTA 링크가 /apply이고 rainbow-outline 스타일을 갖는다", () => {
    render(<HeroCollage />);
    const cta = screen.getByText("파트너스 신청하기");
    expect(cta).toBeDefined();
    expect(cta.getAttribute("href")).toBe("/apply");
    expect(cta.className).toContain("rainbow-outline");
  });

  it("상품 카드가 4장 렌더링된다", () => {
    const { container } = render(<HeroCollage />);
    const images = container.querySelectorAll("img[alt]");
    expect(images.length).toBeGreaterThanOrEqual(4);
  });
});
