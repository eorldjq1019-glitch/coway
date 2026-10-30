import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import Home from "./Home";

const mockFaqs = [
  { id: "1", category: "자격/조건", question: "누구나 할 수 있나요?", answer: "네, 성인이면 누구나 가능합니다." },
  { id: "2", category: "수수료", question: "수수료는 언제 지급되나요?", answer: "익월 지급됩니다." },
];

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      heroSlides: {
        useQuery: () => ({
          data: [],
          isError: false,
          error: null,
        }),
      },
      config: {
        useQuery: () => ({
          data: null,
          isError: false,
          error: null,
        }),
      },
      careerCards: {
        useQuery: () => ({
          data: [],
          isError: false,
          error: null,
        }),
      },
      content: {
        useQuery: ({ type }: { type?: string } = {}) => ({
          data: type === "faq" ? mockFaqs : [],
          isError: false,
          error: null,
          isLoading: false,
        }),
      },
      track: {
        useMutation: () => ({
          mutate: vi.fn(),
        }),
      },
      submitConsultation: {
        useMutation: () => ({
          mutate: vi.fn(),
          isPending: false,
        }),
      },
    },
  },
}));

vi.mock("wouter", () => ({
  Link: ({ href, children, ...rest }: any) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
  useLocation: () => ["/", vi.fn()],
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
    useTransform: () => mockProgress,
    useReducedMotion: () => false,
  };
});

vi.mock("@/lib/attribution", () => ({
  getAttribution: () => ({}),
  getVisitorId: () => "test-visitor-id",
}));

describe("Home Shell Landing v2 FAQ (PL-LP1 / PL-LPW)", () => {
  afterEach(() => {
    cleanup();
  });

  it("LandingHeader에 #faq 앵커 링크가 존재한다", () => {
    const { container } = render(<Home />);
    const faqLinks = container.querySelectorAll("a[href='#faq']");
    expect(faqLinks.length).toBeGreaterThanOrEqual(1);
  });

  it("LandingFaq 섹션 및 질문 목록이 렌더링된다", () => {
    const { container } = render(<Home />);
    const faqSection = container.querySelector("#faq");
    expect(faqSection).not.toBeNull();
    expect(screen.getByText("누구나 할 수 있나요?")).toBeTruthy();
    expect(screen.getByText("네, 성인이면 누구나 가능합니다.")).toBeTruthy();
  });

  it("LandingHeader에 데스크톱 및 모바일 네비게이션이 렌더링된다", () => {
    const { container } = render(<Home />);
    expect(container.querySelector("nav.tabs")).not.toBeNull();
    expect(container.querySelector("nav.mtabs")).not.toBeNull();
  });
});
