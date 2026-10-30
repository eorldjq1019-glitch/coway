import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import Home from "@/pages/Home";
import App from "@/App";

const mockStorage = new Map<string, string>();
const mockLocalStorage = {
  getItem: (key: string) => mockStorage.get(key) ?? null,
  setItem: (key: string, val: string) => mockStorage.set(key, String(val)),
  removeItem: (key: string) => mockStorage.delete(key),
  clear: () => mockStorage.clear(),
};
vi.stubGlobal("localStorage", mockLocalStorage);

let mockIsError = false;
let mockConfigData: any = {
  commission: null,
  businessInfo: null,
  kakaoChannelUrl: null,
  heroCopy: null,
};

const mockTrackMutate = vi.fn();

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({}),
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
          data: [],
          isError: false,
          error: null,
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
  verifyPendingReferral: vi.fn().mockResolvedValue(null),
}));

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: vi.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

let mockLocation = "/";
vi.mock("wouter", async (importOriginal) => {
  const actual = await importOriginal<typeof import("wouter")>();
  return {
    ...actual,
    useLocation: () => [mockLocation, (to: string) => { mockLocation = to; }],
  };
});

describe("Landing v2 Shell (PL-LP1)", () => {
  afterEach(() => {
    cleanup();
    mockIsError = false;
    mockConfigData = { heroCopy: null };
    mockTrackMutate.mockClear();
    mockLocation = "/";
  });

  it("(a) Home 최상위에 .lp 래퍼가 존재한다", () => {
    const { container } = render(<Home />);
    const lp = container.querySelector(".lp");
    expect(lp).not.toBeNull();
  });

  it("(b) config.heroCopy.headline '가\\n나' 이면 '가'와 .gold 안 '나' 렌더링", () => {
    mockConfigData = {
      heroCopy: {
        eyebrow: "테스트 윗줄",
        headline: "가\n나",
        statLine: "",
      },
    };
    const { container } = render(<Home />);
    const h1 = container.querySelector("h1");
    expect(h1).not.toBeNull();
    expect(h1?.textContent).toContain("가");
    const gold = h1?.querySelector(".gold");
    expect(gold).not.toBeNull();
    expect(gold?.textContent).toBe("나");
  });

  it("(c) heroCopy 가 없으면 h1 텍스트에 '약정 끝난 정수기,' 와 '소개만 해도' 포함", () => {
    mockConfigData = { heroCopy: null };
    const { container } = render(<Home />);
    const h1 = container.querySelector("h1");
    expect(h1).not.toBeNull();
    expect(h1?.textContent).toContain("약정 끝난 정수기,");
    expect(h1?.textContent).toContain("소개만 해도");
  });

  it("(d) 섹션 id what, steps, compare 가 존재한다", () => {
    const { container } = render(<Home />);
    expect(container.querySelector("#what")).not.toBeNull();
    expect(container.querySelector("#steps")).not.toBeNull();
    expect(container.querySelector("#compare")).not.toBeNull();
  });

  it("(e) 하단 바 .bar 가 처음 렌더 직후 보인다 (hidden 아님)", () => {
    const { container } = render(<Home />);
    const bar = container.querySelector(".bar");
    expect(bar).not.toBeNull();
    expect(bar?.hasAttribute("hidden")).toBe(false);
  });

  it("(f) page_view track 이 1회 호출된다", () => {
    render(<Home />);
    expect(mockTrackMutate).toHaveBeenCalledWith(
      expect.objectContaining({ eventType: "page_view", path: "/" })
    );
  });

  it("App 렌더 시 / 와 /privacy 모두 옛 SiteHeader·ConsultBar 가 없다(처리방침은 장팀장렌탈 화면)", async () => {
    mockLocation = "/";
    const { container: homeContainer } = render(<App />);
    expect(homeContainer.querySelector(".site-header-nav")).toBeNull();
    expect(homeContainer.querySelector("[aria-label='상담 신청 빠른 실행']")).toBeNull();

    cleanup();
    mockLocation = "/privacy";
    const { container: privacyContainer, findByRole } = render(<App />);
    // Wait for lazy-loaded route to resolve
    await findByRole("link", { name: "본문으로 바로가기" });
    expect(privacyContainer.querySelector(".site-header-nav")).toBeNull();
    expect(privacyContainer.querySelector("[aria-label='상담 신청 빠른 실행']")).toBeNull();
  });
});
