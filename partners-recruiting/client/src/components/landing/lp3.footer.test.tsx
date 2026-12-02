// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LandingFooter } from "./LandingFooter";
import { hash, clamp, layoutWord, lookAt } from "./doodle/math";
import { BUSINESS_INFO_DEFAULTS } from "@shared/businessInfoDefaults";

let mockConfigData: any = {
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
    },
  },
}));

vi.mock("wouter", () => ({
  Link: ({ href, children, className }: any) => (
    <a href={href} className={className} data-wouter-link="true">
      {children}
    </a>
  ),
}));

afterEach(() => {
  cleanup();
  mockConfigData = { businessInfo: null };
  vi.unstubAllEnvs();
});

describe("doodle pure math functions", () => {
  it("hash returns deterministic values matching original", () => {
    expect(hash(0)).toBeCloseTo(0.819311730145273, 5);
    expect(hash(1)).toBeCloseTo(0.10468242550996365, 5);
    expect(hash(42)).toBeCloseTo(0.29113187357143033, 5);
  });

  it("clamp returns constrained values matching original", () => {
    expect(clamp(-5, 0, 10)).toBe(0);
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(15, 0, 10)).toBe(10);
  });

  it("layoutWord matches original layout calculations", () => {
    const res1 = layoutWord([100, 120, 80], 0.1, 50);
    expect(res1.x).toEqual([0, 105, 230]);
    expect(res1.w).toEqual([100, 120, 80]);
    expect(res1.width).toBe(310);

    const res2 = layoutWord([50, -10, 0], 0, 100);
    expect(res2.x).toEqual([0, 50, 50]);
    expect(res2.w).toEqual([50, 0, 0]);
    expect(res2.width).toBe(50);

    const res3 = layoutWord([], 0.2, 50);
    expect(res3.x).toEqual([]);
    expect(res3.w).toEqual([]);
    expect(res3.width).toBe(0);
  });

  it("lookAt matches eye pupil positioning", () => {
    const res1 = lookAt(0, 0, 30, 40, 5, 100);
    expect(res1.x).toBeCloseTo(1.5, 4);
    expect(res1.y).toBeCloseTo(2.0, 4);

    const res2 = lookAt(0, 0, 300, 400, 5, 100);
    expect(res2.x).toBeCloseTo(3.0, 4);
    expect(res2.y).toBeCloseTo(4.0, 4);

    const res3 = lookAt(10, 20, 10, 20, 5, 100);
    expect(res3.x).toBe(0);
    expect(res3.y).toBe(0);
  });
});

describe("LandingFooter", () => {
  it("(a) renders privacy and terms links with exact /privacy and /terms hrefs", () => {
    render(<LandingFooter />);
    const privacyLink = screen.getByRole("link", { name: /개인정보처리방침/ });
    expect(privacyLink).toBeTruthy();
    expect(privacyLink.getAttribute("href")).toBe("/privacy");

    const termsLink = screen.getByRole("link", { name: /이용약관/ });
    expect(termsLink).toBeTruthy();
    expect(termsLink.getAttribute("href")).toBe("/terms");
  });

  it("(b) renders BUSINESS_INFO_DEFAULTS when businessInfo is empty, without 미기입 or SITE_BUSINESS", () => {
    mockConfigData = { businessInfo: null };
    const { container } = render(<LandingFooter />);

    expect(container.textContent).toContain(BUSINESS_INFO_DEFAULTS.companyName);
    expect(container.textContent).toContain(BUSINESS_INFO_DEFAULTS.ceoName);
    expect(container.textContent).toContain(BUSINESS_INFO_DEFAULTS.bizNumber);

    expect(container.textContent).not.toContain("미기입");
    expect(container.textContent).not.toContain("SITE_BUSINESS");
  });

  it("(c) overrides default when config.businessInfo.companyName is provided", () => {
    mockConfigData = {
      businessInfo: {
        companyName: "특수 대리점 주식회사",
      },
    };
    const { container } = render(<LandingFooter />);

    expect(container.textContent).toContain("특수 대리점 주식회사");
    expect(container.textContent).not.toContain(`© 2026 ${BUSINESS_INFO_DEFAULTS.companyName}`);
  });

  it("(d) customer site link depends on VITE_CUSTOMER_SITE_URL", () => {
    vi.stubEnv("VITE_CUSTOMER_SITE_URL", "");
    const { rerender } = render(<LandingFooter />);
    expect(screen.queryByRole("link", { name: /고객 쇼룸 안내/ })).toBeNull();

    vi.stubEnv("VITE_CUSTOMER_SITE_URL", "https://customer.coway.kr");
    rerender(<LandingFooter />);
    const link = screen.getByRole("link", { name: /고객 쇼룸 안내/ });
    expect(link).toBeTruthy();
    expect(link.getAttribute("href")).toBe("https://customer.coway.kr");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
  });

  it("(e) hides calc and reviews when hide prop is supplied", () => {
    const { rerender } = render(<LandingFooter hide={{ calc: true, reviews: true }} />);
    expect(screen.queryByRole("link", { name: /수입 계산/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /활동 후기/ })).toBeNull();

    rerender(<LandingFooter />);
    expect(screen.getByRole("link", { name: /수입 계산/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /활동 후기/ })).toBeTruthy();
  });

  it("(f) 둘러보기 links have anchors #what, #calc, #reviews, #faq", () => {
    render(<LandingFooter />);
    expect(screen.getByRole("link", { name: /하는 일/ }).getAttribute("href")).toBe("#what");
    expect(screen.getByRole("link", { name: /수입 계산/ }).getAttribute("href")).toBe("#calc");
    expect(screen.getByRole("link", { name: /활동 후기/ }).getAttribute("href")).toBe("#reviews");
    expect(screen.getByRole("link", { name: /자주 묻는 질문/ }).getAttribute("href")).toBe("#faq");
  });
});
