import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import Home from "./Home";

let mockIsError = false;
let mockConfigData: any = {
  commission: {
    perUnitKrw: 30000,
    byCategory: { 정수기: 30000 },
    asOf: "2026-09",
  },
  businessInfo: null,
  kakaoChannelUrl: null,
  heroCopy: null,
};

let mockContentData: any = [
  { id: "1", type: "testimonial", author: "홍길동", text: "좋아요" },
];

const mockTrackMutate = vi.fn();

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      heroSlides: {
        useQuery: () => ({
          data: mockIsError ? undefined : [],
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
          data: [],
          isError: false,
          error: null,
        }),
      },
      content: {
        useQuery: () => ({
          data: mockIsError ? undefined : mockContentData,
          isError: mockIsError,
          error: mockIsError ? new Error("reject content") : null,
          isLoading: false,
        }),
      },
      track: {
        useMutation: () => ({
          mutate: mockTrackMutate,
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
  const mockMotionVal = actual.motionValue(0);
  return {
    ...actual,
    useScroll: () => ({
      scrollYProgress: mockMotionVal,
    }),
    useTransform: () => mockMotionVal,
    useReducedMotion: () => false,
  };
});

vi.mock("@/lib/attribution", () => ({
  getAttribution: () => ({}),
  getVisitorId: () => "test-visitor-id",
}));

describe("Home Page (Landing v2 Shell)", () => {
  afterEach(() => {
    cleanup();
    mockIsError = false;
    mockConfigData = {
      commission: {
        perUnitKrw: 30000,
        byCategory: { 정수기: 30000 },
        asOf: "2026-09",
      },
      businessInfo: null,
      kakaoChannelUrl: null,
      heroCopy: null,
    };
    mockContentData = [
      { id: "1", type: "testimonial", author: "홍길동", text: "좋아요" },
    ];
    mockTrackMutate.mockClear();
  });

  it("홈 렌더 시 .lp 컨테이너 및 LandingHeader가 렌더링된다", () => {
    const { container } = render(<Home />);
    expect(container.querySelector(".lp")).not.toBeNull();
    expect(container.querySelector("header.hd")).not.toBeNull();
  });

  it("히어로 섹션 및 패럴랙스 레이어가 렌더링된다", () => {
    const { container } = render(<Home />);
    expect(container.querySelector("#top")).not.toBeNull();
    expect(container.querySelector("[data-parallax-layers]")).not.toBeNull();
  });

  it("정적/동적 섹션(what, steps, vs, calc, compare, reviews, faq, fine)이 렌더링되고 상담 구역(#apply)은 없다 (PL-KK3)", () => {
    const { container } = render(<Home />);
    expect(container.querySelector("#what")).not.toBeNull();
    expect(container.querySelector("#steps")).not.toBeNull();
    expect(container.querySelector("#calc")).not.toBeNull();
    expect(container.querySelector("#compare")).not.toBeNull();
    expect(container.querySelector("#reviews")).not.toBeNull();
    expect(container.querySelector("#faq")).not.toBeNull();
    expect(container.querySelector("#apply")).toBeNull();
    expect(container.querySelector('a[href="/apply"]')).toBeNull();
    expect(container.querySelector(".fine")).not.toBeNull();
  });

  it("하단 고정 바(.bar) 및 맨 위로(.top) 링크가 렌더링된다", () => {
    const { container } = render(<Home />);
    const bar = container.querySelector(".bar");
    expect(bar).not.toBeNull();
    expect(bar?.hasAttribute("hidden")).toBe(false);
    expect(container.querySelector("#toTop")).not.toBeNull();
  });

  it("tRPC config에 heroCopy 가 있을 때 히어로 제목에 반영된다", () => {
    mockConfigData = {
      heroCopy: {
        eyebrow: "신규 부업",
        headline: "첫 번째 줄\n두 번째 줄",
        statLine: "",
      },
    };
    const { container } = render(<Home />);
    const h1 = container.querySelector("h1");
    expect(h1).not.toBeNull();
    expect(h1?.textContent).toContain("첫 번째 줄");
    expect(h1?.textContent).toContain("두 번째 줄");
  });

  it("진입 시 page_view 이벤트가 트래킹된다", () => {
    render(<Home />);
    expect(mockTrackMutate).toHaveBeenCalledWith(
      expect.objectContaining({ eventType: "page_view", path: "/" })
    );
  });
});
