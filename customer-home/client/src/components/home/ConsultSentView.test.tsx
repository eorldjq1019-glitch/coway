// @vitest-environment jsdom
import React from "react";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { describe, expect, it, vi, afterEach } from "vitest";
import { ConsultSentView } from "./ConsultSentView";
import { Dialog } from "@/components/ui/dialog";

vi.mock("@/lib/trpc", () => ({
  trpc: {
    consultations: {
      create: {
        useMutation: () => ({
          mutate: vi.fn(),
          isPending: false,
        }),
      },
      resendSms: {
        useMutation: () => ({
          mutate: vi.fn(),
          isPending: false,
        }),
      },
    },
  },
}));

describe("HOTFIX17-A: ConsultSentView Duplicate Lead & Token Privacy", () => {
  afterEach(() => {
    cleanup();
  });

  const defaultProps = {
    bookingCancelled: false,
    bookingDateLabel: "2026-09-08 (화)",
    bookingTime: "14:00",
    customerName: "홍길동",
    selectedProducts: [{ id: "p1", name: "아이콘 정수기", category: "purifier", monthlyFee: 31900 } as any],
    term: "5년",
    formattedTotalMonthlyFee: "31,900",
    portalToken: "portal-tok-12345",
    copiedPortalLink: false,
    onCopyPortalLink: vi.fn(),
    onOpenBookingManage: vi.fn(),
  };

  it("1. 정상 리드(isDuplicate=false): 포털 토큰 링크 및 예약 관리 버튼 노출", () => {
    render(
      <Dialog open={true}>
        <ConsultSentView {...defaultProps} isDuplicate={false} />
      </Dialog>
    );

    expect(screen.getByText(/상담 요청을 준비했어요/)).toBeDefined();
    expect(screen.getByDisplayValue(/my-consultation\/portal-tok-12345/)).toBeDefined();
    expect(screen.getByText(/예약 날짜·시간 관리/)).toBeDefined();
    expect(screen.queryByText(/이미 접수된 상담이 있습니다/)).toBeNull();
  });

  it("2. 중복 리드(isDuplicate=true): 포털 토큰 미노출 + 재발송 안내 및 버튼 노출", () => {
    const handleResend = vi.fn();
    render(
      <Dialog open={true}>
        <ConsultSentView
          {...defaultProps}
          portalToken={undefined}
          isDuplicate={true}
          onResendSms={handleResend}
        />
      </Dialog>
    );

    expect(screen.queryByDisplayValue(/my-consultation/)).toBeNull();
    expect(screen.queryByText(/예약 날짜·시간 관리/)).toBeNull();
    expect(screen.getByText(/이미 접수된 상담이 있습니다/)).toBeDefined();

    const resendBtn = screen.getByRole("button", { name: /문자 재발송/ });
    expect(resendBtn).toBeDefined();

    fireEvent.click(resendBtn);
    expect(handleResend).toHaveBeenCalledTimes(1);
  });
});
