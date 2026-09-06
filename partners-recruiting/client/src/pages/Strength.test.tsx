// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Strength from "./Strength";

let mockConfigData: any = {
  recruitingClaims: null,
  businessInfo: null,
};

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      config: {
        useQuery: () => ({
          data: mockConfigData,
          isLoading: false,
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

vi.mock("@/lib/attribution", () => ({
  getAttribution: () => ({}),
  getVisitorId: () => "test-visitor-id",
}));

vi.mock("@/components/PageTransition", () => ({
  usePageEntrance: () => false,
  useTabPageTransition: () => ({ isLeaving: false, navigateWithTransition: vi.fn() }),
}));

vi.mock("@/components/TextSizeControl", () => ({
  TextSizeControl: () => <div data-testid="text-size-control" />,
}));

beforeEach(() => {
  window.matchMedia = window.matchMedia || vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  mockConfigData = { recruitingClaims: null, businessInfo: null };
});

describe("Strength page", () => {
  it("does not contain '300' string when recruitingClaims is null", () => {
    mockConfigData = { recruitingClaims: null };
    const { container } = render(<Strength />);

    // When claims is null, "300" must NOT appear in the rendered document
    expect(container.textContent).not.toContain("300");
    expect(screen.getByText(/활동지원금 제도 운영\(세부 기준은 상담 시 안내\)/)).toBeTruthy();
  });

  it("does not contain '300' string when recruitingClaims has no evidenceNote", () => {
    mockConfigData = {
      recruitingClaims: {
        supportMaxAmount: 3000000,
        supportCondition: "내부기준 충족시 지급",
        asOf: "2026-09",
      },
    };
    const { container } = render(<Strength />);

    // When evidenceNote is missing, "300" must NOT appear in the rendered document (0 claims)
    expect(container.textContent).not.toContain("300");
    expect(screen.getByText(/활동지원금 제도 운영\(세부 기준은 상담 시 안내\)/)).toBeTruthy();
  });

  it("displays supportMaxAmount, asOf, and evidenceNote when recruitingClaims has evidenceNote", () => {
    mockConfigData = {
      recruitingClaims: {
        supportMaxAmount: 3000000,
        supportCondition: "내부기준 충족시 지급",
        asOf: "2026-09",
        evidenceNote: "2026년 내부 기준 충족자 한정",
      },
    };
    const { container } = render(<Strength />);

    expect(container.textContent).toContain("300만원의 활동지원금");
    expect(container.textContent).toContain("기준: 2026-09");
    expect(container.textContent).toContain("내부기준 충족시 지급");
    expect(container.textContent).toContain("2026년 내부 기준 충족자 한정");
  });

  it("hides (기준: ...) when asOf is not provided in recruitingClaims", () => {
    mockConfigData = {
      recruitingClaims: {
        supportMaxAmount: 3000000,
        supportCondition: "내부기준 충족시 지급",
        evidenceNote: "2026년 내부 기준 충족자 한정",
      },
    };
    const { container } = render(<Strength />);
    expect(container.textContent).toContain("300만원의 활동지원금");
    expect(container.textContent).not.toContain("기준:");
  });
});
