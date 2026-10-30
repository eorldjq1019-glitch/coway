// @vitest-environment jsdom
import React from "react";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import LegalPage from "../../pages/LegalPage";
import App from "../../App";
import { LandingApply } from "./LandingApply";
import Apply from "../../pages/Apply";
import { kstWeekdayFromDate } from "../../pages/ApplyDayLockNotice";

let mockDocData: any = null;
let mockConfigData: any = {};
let mockLocation = "/privacy";

vi.mock("wouter", () => ({
  useLocation: () => [mockLocation, vi.fn()],
  Route: ({ component: Component }: any) => <Component />,
  Switch: ({ children }: any) => <div>{children}</div>,
  Link: ({ href, children, ...props }: any) => <a href={href} {...props}>{children}</a>,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      legalDoc: { useQuery: () => ({ data: mockDocData, isLoading: false, isError: false }) },
      config: { useQuery: () => ({ data: mockConfigData, isLoading: false }) },
      track: { useMutation: () => ({ mutate: vi.fn() }) },
      submitConsultation: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
  },
}));

vi.mock("@/components/ui/sonner", () => ({ Toaster: () => <div data-testid="toaster" /> }));
vi.mock("@/components/ErrorBoundary", () => ({ default: ({ children }: any) => <>{children}</> }));
vi.mock("@/lib/ga4", () => ({ gaPageView: vi.fn() }));
vi.mock("@/components/LoadingSkeleton", () => ({ LoadingSkeleton: () => <div data-testid="loading-skeleton" /> }));
vi.mock("@/components/ReferralVerifier", () => ({ ReferralVerifier: () => null }));
vi.mock("@/components/SiteHeader", () => ({ SiteHeader: () => <header data-testid="site-header">SiteHeader</header> }));
vi.mock("@/components/ConsultBar", () => ({ ConsultBar: () => <aside data-testid="consult-bar">ConsultBar</aside> }));
vi.mock("@/components/landing/LandingFooter", () => ({ LandingFooter: () => <footer data-testid="landing-footer">LandingFooter</footer> }));
vi.mock("@/components/SiteFooter", () => ({ SiteFooter: () => <footer data-testid="site-footer">SiteFooter</footer> }));
vi.mock("@/components/TextSizeControl", () => ({ TextSizeControl: () => <div data-testid="text-size-control" /> }));
vi.mock("@/lib/attribution", () => ({
  getAttribution: () => ({ referralCode: "REF-TEST" }),
  getVisitorId: () => "visitor-test",
  isReferralVerified: () => true,
}));

describe("PL-BR2A 종합 검증 (br2a.legalKakaoDays.test.tsx)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const storage: Record<string, string> = {};
    const mockStorage = {
      getItem: vi.fn((k: string) => storage[k] ?? null),
      setItem: vi.fn((k: string, v: string) => { storage[k] = String(v); }),
      removeItem: vi.fn((k: string) => { delete storage[k]; }),
      clear: vi.fn(() => { Object.keys(storage).forEach((k) => delete storage[k]); }),
      length: 0,
      key: vi.fn(() => null),
    };
    Object.defineProperty(window, "localStorage", { value: mockStorage, writable: true, configurable: true });
    Object.defineProperty(window, "sessionStorage", { value: mockStorage, writable: true, configurable: true });
    mockDocData = null;
    mockConfigData = {};
    mockLocation = "/privacy";
  });

  afterEach(cleanup);

  describe("§1 LegalPage & App 헤더/바 분기", () => {
    it("LegalPage: contentMd를 h3/li로 렌더하고 <script>는 순수 텍스트로 안전하게 표시", () => {
      mockDocData = {
        title: "개인정보처리방침",
        contentMd: "## 제1조 (목적)\n- 항목 1\n- 항목 2\n<script>alert('xss')</script>",
        version: "2.0",
        effectiveDate: "2026-10-31",
      };
      render(<LegalPage />);
      expect(screen.getByText("개인정보처리방침")).toBeDefined();
      expect(screen.getByText("시행일 2026-10-31 · 버전 2.0")).toBeDefined();
      expect(screen.getByRole("heading", { level: 3, name: "제1조 (목적)" })).toBeDefined();
      expect(screen.getByText("항목 1")).toBeDefined();
      expect(screen.getByText("항목 2")).toBeDefined();
      expect(screen.getByText("<script>alert('xss')</script>")).toBeDefined();
      expect(document.querySelector("script")).toBeNull();
    });

    it("App: /privacy 또는 /terms 에서는 SiteHeader와 ConsultBar가 렌더되지 않음", () => {
      mockLocation = "/privacy";
      const { rerender } = render(<App />);
      expect(screen.queryByTestId("site-header")).toBeNull();
      expect(screen.queryByTestId("consult-bar")).toBeNull();

      mockLocation = "/terms";
      rerender(<App />);
      expect(screen.queryByTestId("site-header")).toBeNull();
      expect(screen.queryByTestId("consult-bar")).toBeNull();
    });
  });

  describe("§2 카카오 버튼 노출 연동", () => {
    it("URL 있음 + 카카오톡 켬 -> 버튼 노출", () => {
      mockConfigData = { kakaoChannelUrl: "https://open.kakao.com/o/sample", applyContactMethods: ["전화", "문자", "카카오톡"] };
      const { container } = render(<LandingApply onInquiry={vi.fn()} />);
      expect(container.querySelector("#kakaoGo")).not.toBeNull();
    });

    it("URL 있음 + 카카오톡 끔 -> 버튼 없음", () => {
      mockConfigData = { kakaoChannelUrl: "https://open.kakao.com/o/sample", applyContactMethods: ["전화", "문자"] };
      const { container } = render(<LandingApply onInquiry={vi.fn()} />);
      expect(container.querySelector("#kakaoGo")).toBeNull();
    });

    it("URL 없음 -> 버튼 없음", () => {
      mockConfigData = { kakaoChannelUrl: null, applyContactMethods: ["전화", "문자", "카카오톡"] };
      const { container } = render(<LandingApply onInquiry={vi.fn()} />);
      expect(container.querySelector("#kakaoGo")).toBeNull();
    });
  });

  describe("§3 상담 쉬는 요일", () => {
    it("오늘이 잠금 요일일 때 안내가 보이고 개인정보 동의 시 제출 버튼 활성", () => {
      const today = kstWeekdayFromDate();
      mockConfigData = { applyLockedWeekdays: [today] };
      const { container } = render(<Apply />);

      const notice = screen.getByTestId("apply-day-lock-notice");
      expect(notice).toBeDefined();
      expect(notice.textContent).toContain("상담 연락이 쉬어요");

      const submitBtn = screen.getByRole("button", { name: "상담 신청하기" }) as HTMLButtonElement;
      expect(submitBtn.disabled).toBe(true);

      const privacyCheckbox = container.querySelector("#consent-checkbox-privacy") as HTMLInputElement;
      fireEvent.click(privacyCheckbox);
      expect(submitBtn.disabled).toBe(false);
    });
  });
});
