// @vitest-environment jsdom
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, act } from "@testing-library/react";
import { Router as WouterRouter } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import CustomerApp from "./CustomerApp";

vi.mock("./hooks/useFeatureFlags", () => ({
  useFeatureFlags: () => ({
    isEmergency: false,
    flags: [],
    flagRecord: {},
    isEnabled: () => true,
    getMessage: () => "",
    isLoading: false,
  }),
}));

vi.mock("./hooks/useReferralAttribution", () => ({
  useReferralAttribution: vi.fn(),
}));

vi.mock("./lib/track", () => ({
  track: vi.fn(),
}));

vi.mock("./pages/CustomerPortal", () => ({
  default: () => <div data-testid="customer-portal">CustomerPortal</div>,
}));

vi.mock("./pages/NotFound", () => ({
  default: () => <div data-testid="not-found">NotFound</div>,
}));

vi.mock("./store/pages/StoreHome", () => ({
  default: () => <div data-testid="store-home">StoreHome</div>,
}));

describe("CustomerApp GA4 gaPageView integration (PL-C1b)", () => {
  let originalGtag: any;

  beforeEach(() => {
    originalGtag = (window as any).gtag;
    (window as any).gtag = vi.fn();
  });

  afterEach(() => {
    (window as any).gtag = originalGtag;
    vi.restoreAllMocks();
  });

  it("라우트 이동 시 gaPageView가 호출되고 토큰 및 쿼리가 비식별화된다", async () => {
    const { hook, navigate } = memoryLocation({
      path: "/my-consultation/abc123token?x=1",
      static: false,
    });

    render(
      <WouterRouter hook={hook}>
        <CustomerApp />
      </WouterRouter>
    );

    const mockGtag = (window as any).gtag as ReturnType<typeof vi.fn>;
    expect(mockGtag).toHaveBeenCalled();

    // 1. /my-consultation/abc123token?x=1 첫 렌더 시 page_view 호출 검증
    const pageViewCalls = mockGtag.mock.calls.filter(
      (call) => call[0] === "event" && call[1] === "page_view"
    );
    expect(pageViewCalls.length).toBeGreaterThanOrEqual(1);

    // 인자 어디에도 토큰이나 쿼리 문자열이 노출되지 않아야 함
    const callArgsString = JSON.stringify(pageViewCalls[0]);
    expect(callArgsString).not.toContain("abc123token");
    expect(callArgsString).not.toContain("x=1");

    // page_path는 마스킹된 토큰이어야 함
    const firstCallParams = pageViewCalls[0][2] as Record<string, unknown>;
    expect(firstCallParams.page_path).toBe("/my-consultation/:token");

    // 2. 다른 경로로 이동 시 gaPageView가 한 번 더 호출된다
    const previousCallCount = pageViewCalls.length;
    await act(async () => {
      navigate("/privacy");
    });

    const updatedPageViewCalls = mockGtag.mock.calls.filter(
      (call) => call[0] === "event" && call[1] === "page_view"
    );
    expect(updatedPageViewCalls.length).toBe(previousCallCount + 1);

    const secondCallParams = updatedPageViewCalls[updatedPageViewCalls.length - 1][2] as Record<string, unknown>;
    expect(secondCallParams.page_path).toBe("/privacy");
  });
});
