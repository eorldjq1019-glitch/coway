// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InquirySheet } from "./InquirySheet";
import { kstWeekdayFromDate } from "@/pages/ApplyDayLockNotice";

const mockSubmitMutate = vi.fn();
const mockTrackMutate = vi.fn();
const mockTrackEvent = vi.fn();
let mockConfigData: any = {};

vi.mock("wouter", () => ({
  useLocation: () => ["", vi.fn()],
}));

vi.mock("@/lib/ga4", () => ({
  gaLead: vi.fn(),
}));

vi.mock("@/lib/track", () => ({
  track: (...args: any[]) => mockTrackEvent(...args),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      submitConsultation: {
        useMutation: () => ({
          mutate: mockSubmitMutate,
          isPending: false,
        }),
      },
      config: {
        useQuery: () => ({ data: mockConfigData, isLoading: false }),
      },
      track: {
        useMutation: () => ({ mutate: mockTrackMutate }),
      },
    },
  },
}));

vi.mock("@/lib/attribution", () => ({
  getAttribution: () => ({ referralCode: "REF-SHEET-LOCK" }),
  getVisitorId: () => "visitor-sheet-test",
  isReferralVerified: () => true,
}));

describe("InquirySheet SheetLock & FormStarted (PL-LP8B)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockConfigData = {
      applyContactMethods: ["전화", "문자", "카카오톡"],
      applyLockedWeekdays: [],
    };
  });

  afterEach(cleanup);

  it("(a) config.applyLockedWeekdays 에 오늘 요일이 들어 있으면 시트에 쉬는 요일 안내 문구가 보이고 동의 시 제출 버튼 활성 및 제출 mutate 1회", () => {
    const today = kstWeekdayFromDate();
    mockConfigData = {
      applyContactMethods: ["전화"],
      applyLockedWeekdays: [today],
    };

    const { container } = render(<InquirySheet open={true} onClose={vi.fn()} />);

    // 잠금 안내 문구가 표시되는지 확인
    const lockNotice = screen.getByTestId("apply-day-lock-notice");
    expect(lockNotice).not.toBeNull();
    expect(lockNotice.textContent).toContain("상담 연락이 쉬어요");

    // 동의 전에는 제출 버튼 disabled
    const submitBtn = screen.getByRole("button", { name: "문의 남기기" }) as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(true);

    // 폼 필수값 채우기
    fireEvent.change(screen.getByPlaceholderText("이름을 입력해 주세요"), { target: { value: "홍길동" } });
    fireEvent.change(screen.getByPlaceholderText("010-0000-0000"), { target: { value: "010-1234-5678" } });
    fireEvent.click(screen.getByLabelText("오전 9시~12시"));
    const privacyCheckbox = container.querySelector("#consent-checkbox-privacy") as HTMLInputElement;
    fireEvent.click(privacyCheckbox);

    // 동의 후 버튼 활성화
    expect(submitBtn.disabled).toBe(false);

    // submit 제출 시 mutate 1회 호출
    const form = container.querySelector("#inqForm") as HTMLFormElement;
    expect(form).not.toBeNull();
    fireEvent.submit(form);
    expect(mockSubmitMutate).toHaveBeenCalledTimes(1);
  });

  it("(b) 잠금이 아니고 필수 동의 체크 시 버튼 활성", () => {
    const today = kstWeekdayFromDate();
    const otherDay = (today + 1) % 7;
    mockConfigData = {
      applyContactMethods: ["전화"],
      applyLockedWeekdays: [otherDay],
    };

    const { container } = render(<InquirySheet open={true} onClose={vi.fn()} />);

    // 잠금 안내(alert)가 아님
    expect(screen.queryByTestId("apply-day-lock-notice")).toBeNull();

    const submitBtn = screen.getByRole("button", { name: "문의 남기기" }) as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(true);

    const privacyCheckbox = container.querySelector("#consent-checkbox-privacy") as HTMLInputElement;
    fireEvent.click(privacyCheckbox);
    expect(submitBtn.disabled).toBe(false);
  });

  it("(c) 시트에서 첫 입력(이름 칸 change) 시 form_started 기록이 1회, 같은 시트에서 다시 입력해도 1회만, 경로 표시는 landing_sheet", () => {
    mockConfigData = {
      applyContactMethods: ["전화"],
      applyLockedWeekdays: [],
    };

    render(<InquirySheet open={true} onClose={vi.fn()} />);

    const nameInput = screen.getByPlaceholderText("이름을 입력해 주세요");

    // 아직 입력 전에는 track 0회 (자동 포커스 상태여도 입력 전에는 track 안 됨)
    expect(mockTrackMutate).not.toHaveBeenCalled();
    expect(mockTrackEvent).not.toHaveBeenCalled();

    // 첫 입력(이름 칸 change)
    fireEvent.change(nameInput, { target: { value: "홍" } });

    // form_started 기록 1회
    expect(mockTrackMutate).toHaveBeenCalledTimes(1);
    expect(mockTrackMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "form_started",
        path: "landing_sheet",
        visitorId: "visitor-sheet-test",
        referralCode: "REF-SHEET-LOCK",
      })
    );
    expect(mockTrackEvent).toHaveBeenCalledWith("apply_start", "landing_sheet");

    // 다시 입력해도 1회만 유지
    fireEvent.change(nameInput, { target: { value: "홍길동" } });
    fireEvent.change(screen.getByPlaceholderText("010-0000-0000"), { target: { value: "010-9999-8888" } });
    expect(mockTrackMutate).toHaveBeenCalledTimes(1);
    expect(mockTrackEvent).toHaveBeenCalledTimes(1);
  });
});
