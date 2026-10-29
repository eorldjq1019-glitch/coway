// @vitest-environment jsdom
import React from "react";
import { render, screen, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { PartnerBankAccountCard } from "./PartnerBankAccountCard";

let mockBankData: any = { isRegistered: true, bankName: "신한은행", maskedAccount: "***-5678" };

vi.mock("@/lib/trpc", () => ({
  trpc: {
    partnerPortal: {
      getBankAccount: {
        useQuery: () => ({ data: mockBankData, isFetching: false, refetch: vi.fn() }),
      },
      saveBankAccount: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
  },
}));

describe("PartnerBankAccountCard pending notice test", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockBankData = { isRegistered: true, bankName: "신한은행", maskedAccount: "***-5678" };
  });
  afterEach(() => {
    cleanup();
  });

  it("pending 이 있으면 '변경 승인 대기 중 (***-1234)' 를 보이고, 사용 중 계좌 표시는 그대로", () => {
    mockBankData = {
      isRegistered: true,
      bankName: "신한은행",
      maskedAccount: "***-5678",
      pending: {
        bankName: "국민은행",
        maskedAccount: "***-1234",
        last4: "1234",
        requestedAt: "2026-10-29T10:00:00Z",
      },
    };

    render(<PartnerBankAccountCard token="test-token" />);

    // 사용 중 계좌 표시 그대로
    expect(screen.getByText(/신한은행 \*\*\*-5678/)).toBeDefined();
    // pending 변경 승인 대기 중 표시
    expect(screen.getByText(/변경 승인 대기 중/)).toBeDefined();
    expect(screen.getByText(/\*\*\*-1234/)).toBeDefined();
  });

  it("pending 만 있고 active 등록이 없는 경우 (첫 신청)", () => {
    mockBankData = {
      isRegistered: false,
      pending: {
        bankName: "국민은행",
        maskedAccount: "***-1234",
        last4: "1234",
        requestedAt: "2026-10-29T10:00:00Z",
      },
    };

    render(<PartnerBankAccountCard token="test-token" />);

    expect(screen.getByText(/등록 승인 대기 중/)).toBeDefined();
    expect(screen.getByText(/국민은행 \*\*\*-1234/)).toBeDefined();
  });
});
