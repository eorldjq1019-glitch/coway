import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import Home from "./Home";

let mockIsError = false;
let mockConfigData: any = {
  commission: null,
  businessInfo: null,
  kakaoChannelUrl: null,
};

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      heroSlides: {
        useQuery: () => ({
          data: mockIsError ? undefined : [
            {
              eyebrow: "코웨이 공식 세컨드잡 모집",
              headline: "상담만 연결해도 쌓이는 수수료",
              statLine: "초기 비용 0원, 자유로운 일정으로 시작하는 프리랜서 세컨드잡 회원",
            },
          ],
          isError: mockIsError,
          error: mockIsError ? new Error("reject heroSlides") : null,
        }),
      },
      config: {
        useQuery: () => ({
          data: mockIsError ? undefined : mockConfigData,
          isError: mockIsError,
          error: mockIsError ? new Error("reject config") : null,
        }),
      },
      careerCards: {
        useQuery: () => ({
          data: mockIsError ? undefined : [],
          isError: mockIsError,
          error: mockIsError ? new Error("reject careerCards") : null,
        }),
      },
      content: {
        useQuery: () => ({
          data: mockIsError ? undefined : [],
          isError: mockIsError,
          error: mockIsError ? new Error("reject content") : null,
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

vi.mock("framer-motion", async (importOriginal) => {
  const actual = await importOriginal<typeof import("framer-motion")>();
  const mockProgress = actual.motionValue(0);
  return {
    ...actual,
    useScroll: () => ({
      scrollYProgress: mockProgress,
    }),
  };
});

vi.mock("@/lib/attribution", () => ({
  getAttribution: () => ({}),
  getVisitorId: () => "test-visitor-id",
}));

describe("Home Page (Portrait Reskin)", () => {
  afterEach(() => {
    cleanup();
    mockIsError = false;
  });

  it("홈 화면 전체에서 .rainbow-outline 클래스를 가진 요소가 정확히 1개 존재한다 (유일한 주 CTA)", () => {
    const { container } = render(<Home />);
    const rainbowOutlines = container.querySelectorAll(".rainbow-outline");
    expect(rainbowOutlines.length).toBe(1);
    expect(rainbowOutlines[0]?.textContent).toContain("내가 신청하고 수수료 받아가자");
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
    expect(shareBtn?.textContent).toContain("공유하기");
  });

  it("카카오 상담 CTA가 #fee500 배경이 아닌 잉크 아웃라인 스타일을 갖는다", () => {
    const { container } = render(<Home />);
    expect(container.textContent).not.toContain("fee500");
    expect(container.innerHTML).not.toContain("fee500");
  });

  it("recruitingClaims.evidenceNote가 비어 있으면 heroTopEarning이 있어도 배너가 렌더링되지 않는다", () => {
    mockConfigData = {
      heroTopEarning: "5,200,000",
      recruitingClaims: { evidenceNote: "" },
    };
    render(<Home />);
    expect(document.querySelector(".hero-earnings-banner")).toBeNull();
  });

  it("recruitingClaims.evidenceNote가 존재하면 heroTopEarning 배너가 정상 렌더링된다", () => {
    mockConfigData = {
      heroTopEarning: "5,200,000",
      recruitingClaims: { evidenceNote: "2026년 상반기 실적 기준" },
    };
    render(<Home />);
    const banner = document.querySelector(".hero-earnings-banner");
    expect(banner).not.toBeNull();
    expect(banner?.textContent).toContain("5,200,000");
    expect(banner?.textContent).toContain("2026년 상반기 실적 기준");
  });

  it("tRPC mock이 reject / 오류로 실패해도 지갑 금액, FAQ 4개, CTA가 정상 렌더링되고 degraded 안내 배너가 표시된다", () => {
    mockIsError = true;
    const { container } = render(<Home />);

    const banner = container.querySelector('[role="status"]');
    expect(banner).not.toBeNull();
    expect(banner?.textContent).toContain("일부 정보를 불러오지 못했습니다");

    const rainbowOutlines = container.querySelectorAll(".rainbow-outline");
    expect(rainbowOutlines.length).toBe(1);
    expect(rainbowOutlines[0]?.textContent).toContain("내가 신청하고 수수료 받아가자");

    expect(container.querySelector("[aria-label='예상 수입 지갑']")).not.toBeNull();
    expect(container.textContent).toMatch(/[\d,]+원/);

    const faqQuestions = container.querySelectorAll("button[aria-controls^='faq-answer-']");
    expect(faqQuestions.length).toBeGreaterThanOrEqual(4);
  });

  it("초기 마운트 시 지갑 카드에 시뮬레이터 금액이 덮어써지지 않고 시나리오 라벨과 금액이 유지된다", () => {
    const { container } = render(<Home />);
    expect(container.textContent).not.toContain("시뮬레이터 입력 기준");
    expect(container.textContent).not.toContain("내 조건으로 계산한 예시");
    expect(container.textContent).toContain("정수기 3대 추천 시");
  });
});
