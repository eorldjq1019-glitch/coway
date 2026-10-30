// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Apply from "./Apply";

const mockSubmitMutate = vi.fn();
const mockConfigUseQuery = vi.fn();

vi.mock("wouter", () => ({
  useLocation: () => ["", vi.fn()],
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      submitConsultation: {
        useMutation: () => ({ mutate: mockSubmitMutate, isPending: false }),
      },
      track: { useMutation: () => ({ mutate: vi.fn() }) },
      config: { useQuery: () => mockConfigUseQuery() },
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

describe("PL-HK4 — 신청 잠금 요일을 늘 보이게, 고를 수 없게 (hk4.test.tsx)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const storage: Record<string, string> = {};
    const mockStorage = {
      getItem: vi.fn((key: string) => storage[key] ?? null),
      setItem: vi.fn((key: string, val: string) => { storage[key] = String(val); }),
      removeItem: vi.fn((key: string) => { delete storage[key]; }),
      clear: vi.fn(() => { Object.keys(storage).forEach((k) => delete storage[k]); }),
      length: 0,
      key: vi.fn(() => null),
    };
    Object.defineProperty(window, "localStorage", { value: mockStorage, writable: true, configurable: true });
    Object.defineProperty(window, "sessionStorage", { value: mockStorage, writable: true, configurable: true });

    window.matchMedia = window.matchMedia || vi.fn().mockImplementation((query: string) => ({
      matches: false, media: query, onchange: null,
      addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(),
      removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
    }));
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("잠금 [2,4]·오늘 금요일(5) -> 회색 안내 표시, 빨간 경고 없음, 화·목 체크박스 disabled, 월 체크박스 enabled", () => {
    // 2026-10-23은 금요일 (KST 기준)
    // 2026-10-23T12:00:00+09:00 = 2026-10-23T03:00:00Z
    vi.setSystemTime(new Date("2026-10-23T03:00:00Z"));

    mockConfigUseQuery.mockReturnValue({
      data: { applyLockedWeekdays: [2, 4] },
      isLoading: false,
    });

    render(<Apply />);

    // 1. 회색 안내 표시 및 문구 확인
    const infoNotice = screen.getByTestId("apply-day-lock-info");
    expect(infoNotice).toBeDefined();
    expect(infoNotice.textContent).toBe("화·목요일은 상담 연락이 쉬어요. 신청은 언제든 가능하고, 가능한 날 연락드려요.");

    // 빨간 경고는 없어야 함
    expect(screen.queryByTestId("apply-day-lock-notice")).toBeNull();

    // 2. 화, 목 체크박스 disabled 확인
    const tueCheckbox = screen.getByLabelText(/화.*신청 불가/) as HTMLInputElement;
    const thuCheckbox = screen.getByLabelText(/목.*신청 불가/) as HTMLInputElement;
    const monCheckbox = screen.getByLabelText(/^월$/) as HTMLInputElement;

    expect(tueCheckbox.disabled).toBe(true);
    expect(thuCheckbox.disabled).toBe(true);
    expect(monCheckbox.disabled).toBe(false);
  });

  it("오늘이 목요일(4) -> 빨간 경고 표시되고 개인정보 동의 시 제출 버튼 활성화", () => {
    // 2026-10-22는 목요일 (KST 기준)
    // 2026-10-22T12:00:00+09:00 = 2026-10-22T03:00:00Z
    vi.setSystemTime(new Date("2026-10-22T03:00:00Z"));

    mockConfigUseQuery.mockReturnValue({
      data: { applyLockedWeekdays: [2, 4] },
      isLoading: false,
    });

    const { container } = render(<Apply />);

    // 빨간 경고 노출 확인
    const notice = screen.getByTestId("apply-day-lock-notice");
    expect(notice).toBeDefined();
    expect(notice.textContent).toContain("상담 연락이 쉬어요");

    // 회색 안내는 표시되지 않아야 함
    expect(screen.queryByTestId("apply-day-lock-info")).toBeNull();

    // 동의 전 제출 버튼 disabled
    const submitBtn = screen.getByRole("button", { name: "상담 신청하기" }) as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(true);

    // 동의 후 제출 버튼 활성화 (신청은 365일 접수)
    const privacyCheckbox = container.querySelector("#consent-checkbox-privacy") as HTMLInputElement;
    fireEvent.click(privacyCheckbox);
    expect(submitBtn.disabled).toBe(false);
  });

  it("저장해 둔 초안(preferredDays)에 잠금 요일이 들어 있으면 처음 렌더 때 빼고 시작", () => {
    window.localStorage.setItem(
      "coway-partners-apply-preferences",
      JSON.stringify({ preferredDays: ["월", "화", "수"] })
    );

    mockConfigUseQuery.mockReturnValue({
      data: { applyLockedWeekdays: [2, 4] }, // 화(2), 목(4) 잠금
      isLoading: false,
    });

    render(<Apply />);

    const monCheckbox = screen.getByLabelText(/^월$/) as HTMLInputElement;
    const tueCheckbox = screen.getByLabelText(/화.*신청 불가/) as HTMLInputElement;
    const wedCheckbox = screen.getByLabelText(/^수$/) as HTMLInputElement;

    expect(monCheckbox.checked).toBe(true);
    expect(tueCheckbox.checked).toBe(false);
    expect(wedCheckbox.checked).toBe(true);

    window.localStorage.clear();
  });

  it("잠금 없음 -> 안내 없음·모든 요일 enabled", () => {
    mockConfigUseQuery.mockReturnValue({
      data: { applyLockedWeekdays: [] },
      isLoading: false,
    });

    render(<Apply />);

    // 안내 박스 둘 다 없음
    expect(screen.queryByTestId("apply-day-lock-notice")).toBeNull();
    expect(screen.queryByTestId("apply-day-lock-info")).toBeNull();

    // 모든 요일 체크박스 enabled (평일 월~금)
    const days = ["월", "화", "수", "목", "금"];
    for (const day of days) {
      const checkbox = screen.getByLabelText(day) as HTMLInputElement;
      expect(checkbox.disabled).toBe(false);
    }
  });
});
