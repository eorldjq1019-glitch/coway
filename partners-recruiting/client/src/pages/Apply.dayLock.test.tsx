// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Apply from "./Apply";
import { kstWeekdayFromDate } from "./ApplyDayLockNotice";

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

describe("Apply.dayLock — 요일별 신청 잠금 안내 및 버튼 제어", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.matchMedia = window.matchMedia || vi.fn().mockImplementation((query: string) => ({
      matches: false, media: query, onchange: null,
      addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(),
      removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
    }));
  });

  afterEach(() => {
    cleanup();
  });

  it("잠긴 날 -> 안내 보임·버튼 활성", () => {
    const today = kstWeekdayFromDate();
    mockConfigUseQuery.mockReturnValue({
      data: { applyLockedWeekdays: [today] },
      isLoading: false,
    });

    const { container } = render(<Apply />);

    // 안내 박스 노출 확인 (쉬는 요일 안내)
    const notice = screen.getByTestId("apply-day-lock-notice");
    expect(notice).toBeDefined();
    expect(notice.textContent).toContain("상담 연락이 쉬어요");

    // 개인정보 동의 전: disabled, 체크 후: 활성화 (신청은 365일 접수 가능)
    const submitBtn = screen.getByRole("button", { name: "상담 신청하기" }) as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(true);

    const privacyCheckbox = container.querySelector("#consent-checkbox-privacy") as HTMLInputElement;
    fireEvent.click(privacyCheckbox);
    expect(submitBtn.disabled).toBe(false);
  });

  it("아닌 날 -> 안내 없음·버튼 활성", () => {
    const today = kstWeekdayFromDate();
    const otherDay = (today + 1) % 7;
    mockConfigUseQuery.mockReturnValue({
      data: { applyLockedWeekdays: [otherDay] },
      isLoading: false,
    });

    const { container } = render(<Apply />);

    // 당일 잠금 안내 박스(빨간 경고) 없음 확인
    expect(screen.queryByTestId("apply-day-lock-notice")).toBeNull();
    // 상시 잠금 안내 박스(회색 안내) 표시 확인
    expect(screen.getByTestId("apply-day-lock-info")).toBeDefined();

    // 개인정보 동의 체크 전: disabled, 체크 후: 활성화
    const submitBtn = screen.getByRole("button", { name: "상담 신청하기" }) as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(true);

    const privacyCheckbox = container.querySelector("#consent-checkbox-privacy") as HTMLInputElement;
    fireEvent.click(privacyCheckbox);
    expect(submitBtn.disabled).toBe(false);
  });

  it("config 로딩 중 -> 버튼 상태 지금과 동일", () => {
    mockConfigUseQuery.mockReturnValue({
      data: undefined,
      isLoading: true,
    });

    const { container } = render(<Apply />);

    // 안내 박스 없음
    expect(screen.queryByTestId("apply-day-lock-notice")).toBeNull();

    // 동의 전 disabled, 동의 후 활성화
    const submitBtn = screen.getByRole("button", { name: "상담 신청하기" }) as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(true);

    const privacyCheckbox = container.querySelector("#consent-checkbox-privacy") as HTMLInputElement;
    fireEvent.click(privacyCheckbox);
    expect(submitBtn.disabled).toBe(false);
  });
});
