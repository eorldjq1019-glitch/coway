/** @vitest-environment jsdom */
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { ReferralCodeToggleList } from "./ReferralCodeToggleList";
import { PartnerWithdrawDialog } from "./PartnerWithdrawDialog";
import { PARTNER_WITHDRAW_TEXTS } from "@/lib/partnerWithdrawTexts";
import { toast } from "sonner";

let mockRole = "agent";
const mockMutate = vi.fn();
let mockIsPending = false;
let mockCodes: any[] = [];

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("../../lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      partnerAdmin: { referralCodes: { invalidate: vi.fn() } },
    }),
    admin: {
      me: {
        useQuery: () => ({ data: { role: mockRole } }),
      },
    },
    partnerAdmin: {
      referralCodes: {
        useQuery: () => ({ data: mockCodes, isLoading: false }),
      },
      setReferralCodeEnabled: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
    partnerWithdraw: {
      withdraw: {
        useMutation: () => ({
          mutate: (...args: any[]) => {
            mockIsPending = true;
            mockMutate(...args);
          },
          get isPending() {
            return mockIsPending;
          },
        }),
      },
    },
  },
}));

describe("SJ3: PartnerWithdrawDialog & ReferralCodeToggleList tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRole = "agent";
    mockIsPending = false;
    mockCodes = [
      { id: "1", code: "CWTEST", partnerName: "테스터", enabled: true },
    ];
  });

  afterEach(() => {
    cleanup();
  });

  it("manager 에게는 버튼 없음, president 에게 있음", () => {
    mockRole = "manager";
    const { rerender } = render(<ReferralCodeToggleList />);
    expect(screen.queryByTestId("partner-withdraw-btn")).toBeNull();

    mockRole = "agent";
    rerender(<ReferralCodeToggleList />);
    expect(screen.queryByTestId("partner-withdraw-btn")).toBeNull();

    mockRole = "president";
    rerender(<ReferralCodeToggleList />);
    expect(screen.getByTestId("partner-withdraw-btn")).toBeDefined();

    mockRole = "super_admin";
    rerender(<ReferralCodeToggleList />);
    expect(screen.getByTestId("partner-withdraw-btn")).toBeDefined();
  });

  it("사유 없으면 확인 비활성, 2자 이상 입력 시 활성화", () => {
    render(
      <PartnerWithdrawDialog
        open={true}
        code="CWTEST"
        onOpenChange={vi.fn()}
      />
    );

    const confirmBtn = screen.getByTestId(
      "partner-withdraw-confirm-btn"
    ) as HTMLButtonElement;
    expect(confirmBtn.disabled).toBe(true);

    const textarea = screen.getByTestId(
      "partner-withdraw-reason"
    ) as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: "가" } });
    expect(confirmBtn.disabled).toBe(true);

    fireEvent.change(textarea, { target: { value: "탈퇴" } });
    expect(confirmBtn.disabled).toBe(false);
  });

  it("확인 시 빠른 두 번 클릭에도 mutate 1회", () => {
    render(
      <PartnerWithdrawDialog
        open={true}
        code="CWTEST"
        onOpenChange={vi.fn()}
      />
    );

    const confirmBtn = screen.getByTestId(
      "partner-withdraw-confirm-btn"
    ) as HTMLButtonElement;
    const textarea = screen.getByTestId(
      "partner-withdraw-reason"
    ) as HTMLTextAreaElement;

    fireEvent.change(textarea, { target: { value: "활동 중단 요청" } });
    expect(confirmBtn.disabled).toBe(false);

    fireEvent.click(confirmBtn);
    fireEvent.click(confirmBtn);

    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(mockMutate).toHaveBeenCalledWith(
      {
        code: "CWTEST",
        reason: "활동 중단 요청",
      },
      expect.anything()
    );
  });

  it("이미 탈퇴한 코드는 버튼 대신 탈퇴 배지 렌더", () => {
    mockRole = "president";
    mockCodes = [
      {
        id: "1",
        code: "CW_WITHDRAWN",
        partnerName: "탈퇴회원",
        enabled: false,
        withdrawnAt: new Date("2026-10-19T10:00:00Z"),
      },
    ];
    render(<ReferralCodeToggleList />);
    expect(screen.queryByTestId("partner-withdraw-btn")).toBeNull();
    const badge = screen.getByTestId("partner-withdraw-badge");
    expect(badge).toBeDefined();
    expect(badge.textContent).toContain(PARTNER_WITHDRAW_TEXTS.badgePrefix);
  });

  it("PRECONDITION_FAILED 에러 시 해당 메시지를 토스트 에러로 표시", () => {
    render(
      <PartnerWithdrawDialog
        open={true}
        code="CWTEST"
        onOpenChange={vi.fn()}
      />
    );

    const textarea = screen.getByTestId("partner-withdraw-reason") as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: "활동 중단 요청" } });

    const confirmBtn = screen.getByTestId("partner-withdraw-confirm-btn") as HTMLButtonElement;
    fireEvent.click(confirmBtn);

    expect(mockMutate).toHaveBeenCalledTimes(1);
    const options = mockMutate.mock.calls[0][1];
    const errMsg = "정산이 끝나지 않은 보상이 있어 탈퇴를 보류합니다. 정산·지급을 마친 뒤 다시 시도하세요.";
    options.onError({ message: errMsg });

    expect(toast.error).toHaveBeenCalledWith(errMsg);
  });
});
