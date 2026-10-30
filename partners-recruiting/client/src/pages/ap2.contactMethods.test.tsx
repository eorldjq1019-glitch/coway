// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Apply from "./Apply";

let mockConfigData: any = null;
let mockStorage: Record<string, string> = {};

vi.mock("wouter", () => ({
  useLocation: () => ["", vi.fn()],
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      submitConsultation: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      track: { useMutation: () => ({ mutate: vi.fn() }) },
      config: { useQuery: () => ({ data: mockConfigData }) },
    },
  },
}));

vi.mock("@/lib/attribution", () => ({
  getAttribution: () => ({ referralCode: "REF123" }),
  getVisitorId: () => "test-visitor-id",
  isReferralVerified: () => true,
}));

vi.mock("@/components/TextSizeControl", () => ({
  TextSizeControl: () => <div data-testid="text-size-control" />,
}));

vi.mock("@/components/SiteFooter", () => ({
  SiteFooter: () => <div data-testid="site-footer" />,
}));

describe("Apply Page Contact Methods (PL-AP2)", () => {
  beforeEach(() => {
    mockConfigData = null;
    mockStorage = {};
    const fakeStorage = {
      getItem: (k: string) => mockStorage[k] ?? null,
      setItem: (k: string, v: string) => { mockStorage[k] = v; },
      removeItem: (k: string) => { delete mockStorage[k]; },
      clear: () => { mockStorage = {}; },
      key: (i: number) => Object.keys(mockStorage)[i] ?? null,
      get length() { return Object.keys(mockStorage).length; },
    };
    Object.defineProperty(window, "localStorage", { value: fakeStorage, writable: true, configurable: true });
    Object.defineProperty(window, "sessionStorage", { value: fakeStorage, writable: true, configurable: true });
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
  });

  it("does not render disabled contact methods in DOM (queryByDisplayValue null)", () => {
    mockConfigData = { applyContactMethods: ["전화", "카카오톡"] };
    render(<Apply />);
    expect(screen.queryByDisplayValue("문자 메시지")).toBeNull();
    expect(screen.getByDisplayValue("전화")).toBeDefined();
    expect(screen.getByDisplayValue("카카오톡")).toBeDefined();
  });

  it("clears selection if draft has disabled contact method", () => {
    window.localStorage.setItem(
      "coway-partners-apply-preferences",
      JSON.stringify({ preferredContactMethod: "문자 메시지" })
    );
    mockConfigData = { applyContactMethods: ["전화", "카카오톡"] };
    render(<Apply />);
    const phoneRadio = screen.getByDisplayValue("전화") as HTMLInputElement;
    const kakaoRadio = screen.getByDisplayValue("카카오톡") as HTMLInputElement;
    expect(phoneRadio.checked).toBe(false);
    expect(kakaoRadio.checked).toBe(false);
    expect(screen.queryByDisplayValue("문자 메시지")).toBeNull();
  });

  it("automatically selects the method if only one is enabled", () => {
    mockConfigData = { applyContactMethods: ["카카오톡"] };
    render(<Apply />);
    const kakaoRadio = screen.getByDisplayValue("카카오톡") as HTMLInputElement;
    expect(kakaoRadio).toBeDefined();
    expect(kakaoRadio.checked).toBe(true);
  });

  it("renders all three contact methods when config is missing", () => {
    mockConfigData = null;
    render(<Apply />);
    expect(screen.getByDisplayValue("전화")).toBeDefined();
    expect(screen.getByDisplayValue("문자 메시지")).toBeDefined();
    expect(screen.getByDisplayValue("카카오톡")).toBeDefined();
  });
});
