import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import Home from "./Home";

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
        useQuery: () => ({
          data: [],
          isError: false,
          error: null,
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
    useTransform: () => mockProgress,
    useReducedMotion: () => false,
  };
});

vi.mock("@/lib/attribution", () => ({
  getAttribution: () => ({}),
  getVisitorId: () => "test-visitor-id",
}));

describe("Home Shell Landing v2 FAQ (PL-LP1)", () => {
  afterEach(() => {
    cleanup();
  });

  it("LandingHeader에 #faq 앵커 링크가 존재한다", () => {
    const { container } = render(<Home />);
    const faqLinks = container.querySelectorAll("a[href='#faq']");
    expect(faqLinks.length).toBeGreaterThanOrEqual(1);
  });

  it("LandingHeader에 데스크톱 및 모바일 네비게이션이 렌더링된다", () => {
    const { container } = render(<Home />);
    expect(container.querySelector("nav.tabs")).not.toBeNull();
    expect(container.querySelector("nav.mtabs")).not.toBeNull();
  });
});
