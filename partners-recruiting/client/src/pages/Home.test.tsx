import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import Home from "./Home";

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
      config: {
        useQuery: () => ({
          data: {
            commission: null,
            businessInfo: null,
            kakaoChannelUrl: null,
          },
        }),
      },
      careerCards: {
        useQuery: () => ({
          data: [],
        }),
      },
      content: {
        useQuery: () => ({
          data: [],
        }),
      },
      track: {
        useMutation: () => ({
          mutate: vi.fn(),
        }),
      },
    },
  },
}));

vi.mock("@/components/PageTransition", () => ({
  usePageEntrance: () => false,
  useTabPageTransition: () => ({ isLeaving: false, navigateWithTransition: vi.fn() }),
}));

vi.mock("@/lib/attribution", () => ({
  getAttribution: () => ({}),
  getVisitorId: () => "test-visitor-id",
}));

describe("Home Page (Portrait Reskin)", () => {
  afterEach(() => {
    cleanup();
  });

  it("홈 화면 전체에서 .rainbow-outline 클래스를 가진 요소가 정확히 1개 존재한다 (유일한 주 CTA)", () => {
    const { container } = render(<Home />);
    const rainbowOutlines = container.querySelectorAll(".rainbow-outline");
    expect(rainbowOutlines.length).toBe(1);
    expect(rainbowOutlines[0]!.textContent).toContain("파트너스 신청하기");
  });

  it("HeroCollage와 WalletCard가 홈에 렌더링된다", () => {
    const { container } = render(<Home />);
    expect(container.querySelector("#hero-cta")).not.toBeNull();
    expect(container.querySelector("[aria-label='예상 수입 지갑']")).not.toBeNull();
  });

  it("히어로 아래에 공유하기 버튼(#share-button)이 존재한다", () => {
    render(<Home />);
    const shareBtn = document.getElementById("share-button");
    expect(shareBtn).not.toBeNull();
    expect(shareBtn!.textContent).toContain("공유하기");
  });

  it("카카오 상담 CTA가 #fee500 배경이 아닌 잉크 아웃라인 스타일을 갖는다", () => {
    const { container } = render(<Home />);
    expect(container.textContent).not.toContain("fee500");
    expect(container.innerHTML).not.toContain("fee500");
  });
});
