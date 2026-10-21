import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, cleanup, waitFor } from "@testing-library/react";
import { MaintenanceScreen } from "./MaintenanceScreen";
import App from "../App";

const mockStorage = new Map<string, string>();
const mockLocalStorage = {
  getItem: (key: string) => mockStorage.get(key) ?? null,
  setItem: (key: string, val: string) => mockStorage.set(key, String(val)),
  removeItem: (key: string) => mockStorage.delete(key),
  clear: () => mockStorage.clear(),
};
vi.stubGlobal("localStorage", mockLocalStorage);

vi.mock("@/components/SiteHeader", () => ({
  SiteHeader: () => <header data-testid="site-header">Header</header>,
}));

vi.mock("@/components/ui/sonner", () => ({
  Toaster: () => null,
}));

vi.mock("@/components/ConsultBar", () => ({
  ConsultBar: () => <div data-testid="consult-bar">ConsultBar</div>,
}));

vi.mock("@/components/ReferralVerifier", () => ({
  ReferralVerifier: () => null,
}));

vi.mock("@/pages/Home", () => ({
  default: () => <div data-testid="home-page">Home</div>,
}));

describe("MaintenanceScreen", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("1. 점검 화면 단독 렌더링 시 안내 문구가 올바르게 표시된다", () => {
    const { getByText, getByTestId } = render(<MaintenanceScreen />);
    expect(getByTestId("maintenance-screen")).toBeTruthy();
    expect(getByText("현재 점검 중입니다")).toBeTruthy();
    expect(getByText("잠시 후 다시 접속해 주세요.")).toBeTruthy();
  });

  it("2. App 진입 시 /api/maintenance active=true 이면 점검 화면을 렌더링한다", async () => {
    globalThis.fetch = vi.fn().mockImplementation((url: string) => {
      if (typeof url === "string" && url.includes("/api/maintenance")) {
        return Promise.resolve({
          status: 200,
          json: async () => ({ active: true }),
        } as Response);
      }
      return Promise.resolve({
        status: 200,
        json: async () => ({}),
      } as Response);
    });

    const { findByText } = render(<App />);
    expect(await findByText("현재 점검 중입니다")).toBeTruthy();
    expect(await findByText("잠시 후 다시 접속해 주세요.")).toBeTruthy();
  });

  it("3. API 호출이 503 MAINTENANCE를 반환하면 점검 화면으로 전환된다", async () => {
    let return503 = false;
    const mockFetch = vi.fn().mockImplementation((url: string) => {
      if (return503) {
        return Promise.resolve({
          status: 503,
          clone: () => ({
            json: async () => ({ error: "MAINTENANCE" }),
          }),
          json: async () => ({ error: "MAINTENANCE" }),
        } as any);
      }
      if (typeof url === "string" && url.includes("/api/maintenance")) {
        return Promise.resolve({
          status: 200,
          json: async () => ({ active: false }),
        } as Response);
      }
      return Promise.resolve({
        status: 200,
        json: async () => ({}),
      } as Response);
    });
    globalThis.fetch = mockFetch;
    window.fetch = mockFetch;

    const { queryByText, findByText } = render(<App />);
    expect(queryByText("현재 점검 중입니다")).toBeNull();

    // 503 MAINTENANCE 응답 활성화 후 호출
    return503 = true;
    await window.fetch("/api/trpc/public.submitConsultation");

    expect(await findByText("현재 점검 중입니다")).toBeTruthy();
    expect(await findByText("잠시 후 다시 접속해 주세요.")).toBeTruthy();
  });
});
