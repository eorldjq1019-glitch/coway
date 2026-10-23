// @vitest-environment jsdom
import React from "react";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { PartnerBankAccountAdminCard } from "./PartnerBankAccountAdminCard";
import { PartnerLeadDetailPanel, type DetailData } from "./PartnerLeadDetailPanel";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

let mockUserRole = "manager";
let mockBankData: any = {
  isRegistered: true,
  bankName: "국민은행",
  last4: "1234",
  maskedAccount: "***-1234",
  accountHolderMasked: "홍*동",
};
let mockRevealAccount = "12345678901234";
const mockRevealMutateAsync = vi.fn();

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({ t: (k: string, opts?: any) => opts?.defaultValue ?? k }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      partnerAdmin: { leadDetail: { invalidate: vi.fn() } },
    }),
    admin: {
      me: {
        useQuery: () => ({
          data: { role: mockUserRole, name: "관리자" },
          isLoading: false,
        }),
      },
    },
    adminOps: {
      unmaskConsultationPhone: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
    partnerAdmin: {
      bankAccountView: {
        useQuery: () => ({
          data: mockBankData,
          isLoading: false,
        }),
      },
      revealBankAccount: {
        useMutation: (opts?: any) => ({
          mutateAsync: async (args: any) => {
            mockRevealMutateAsync(args);
            return { accountNumber: mockRevealAccount, bankName: "국민은행", last4: "1234" };
          },
          reset: vi.fn(),
          isPending: false,
        }),
      },
    },
  },
}));

function makeDetailData(status: "pending" | "approved" | "rejected"): DetailData {
  return {
    lead: {
      id: "lead-test-1",
      name: "테스트리드",
      phone: "010-1234-5678",
      status: "lead",
      priority: "high",
      partnerApprovalStatus: status,
      createdAt: "2026-10-23T00:00:00Z",
    },
    notes: [],
    events: [],
  };
}

describe("PartnerBankAccountAdminCard & Panel controls integration", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    mockUserRole = "manager";
    mockBankData = {
      isRegistered: true,
      bankName: "국민은행",
      last4: "1234",
      maskedAccount: "***-1234",
      accountHolderMasked: "홍*동",
    };
    queryClient = new QueryClient();
    vi.spyOn(window, "confirm").mockImplementation(() => true);
  });

  afterEach(() => {
    cleanup();
  });

  it("1. 승인 전 회원 → 카드 없음 (null 렌더)", () => {
    const { container } = render(
      <PartnerBankAccountAdminCard
        partnerId="lead-test-1"
        isManagerOrAbove={true}
        approvalStatus="pending"
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it("2. 승인 완료 + 미등록 → 미등록 안내 문구 표시", () => {
    mockBankData = { isRegistered: false };
    render(
      <PartnerBankAccountAdminCard
        partnerId="lead-test-1"
        isManagerOrAbove={true}
        approvalStatus="approved"
      />
    );
    expect(screen.getByText("정산 계좌")).toBeDefined();
    expect(
      screen.getByText("아직 정산 계좌를 등록하지 않았습니다 — 파트너 포털에서 등록합니다")
    ).toBeDefined();
  });

  it("3. 승인 완료 + 팀장 → 계좌 마스킹 표시 및 '계좌 보기' 버튼 없음", () => {
    mockUserRole = "manager";
    render(
      <PartnerBankAccountAdminCard
        partnerId="lead-test-1"
        isManagerOrAbove={true}
        approvalStatus="approved"
      />
    );
    expect(screen.getByText(/국민은행 \*\*\*-1234/)).toBeDefined();
    expect(screen.getByText(/예금주 홍\*동/)).toBeDefined();
    expect(screen.queryByText("계좌 보기")).toBeNull();
  });

  it("4. 승인 완료 + 대표 → 확인 후 reveal 1회 호출 및 평문 표시", async () => {
    mockUserRole = "president";
    render(
      <PartnerBankAccountAdminCard
        partnerId="lead-test-1"
        isManagerOrAbove={true}
        approvalStatus="approved"
      />
    );
    const btn = screen.getByText("계좌 보기");
    fireEvent.click(btn);

    expect(window.confirm).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(mockRevealMutateAsync).toHaveBeenCalledWith({ partnerId: "lead-test-1" });
    });
    expect(screen.getByText(/12345678901234/)).toBeDefined();
  });

  it("5. 승인 완료 + 대표 → 확인 취소 시 호출 0회", () => {
    mockUserRole = "president";
    vi.spyOn(window, "confirm").mockReturnValue(false);

    render(
      <PartnerBankAccountAdminCard
        partnerId="lead-test-1"
        isManagerOrAbove={true}
        approvalStatus="approved"
      />
    );
    const btn = screen.getByText("계좌 보기");
    fireEvent.click(btn);

    expect(window.confirm).toHaveBeenCalledTimes(1);
    expect(mockRevealMutateAsync).not.toHaveBeenCalled();
    expect(screen.queryByText(/12345678901234/)).toBeNull();
  });

  it("6. Panel '담당 및 진행' 숨김: approved 면 ControlsSection 숨김, pending/rejected 면 표시", () => {
    const dummyProps = {
      isOpen: true,
      onClose: vi.fn(),
      selectedId: "lead-test-1",
      staffList: [],
      isApproving: false,
      isRejecting: false,
      onApprovePartner: vi.fn(),
      onRejectPartner: vi.fn(),
      onUpdateLead: vi.fn(),
      note: "",
      setNote: vi.fn(),
      isAddingNote: false,
      onAddNote: vi.fn(),
      onRefetch: vi.fn(),
    };

    // approved
    const { rerender } = render(
      <PartnerLeadDetailPanel
        {...dummyProps}
        detailData={makeDetailData("approved")}
      />
    );
    expect(screen.queryByText("담당 및 진행")).toBeNull();

    // pending
    rerender(
      <PartnerLeadDetailPanel
        {...dummyProps}
        detailData={makeDetailData("pending")}
      />
    );
    expect(screen.getByText("담당 및 진행")).toBeDefined();

    // rejected
    rerender(
      <PartnerLeadDetailPanel
        {...dummyProps}
        detailData={makeDetailData("rejected")}
      />
    );
    expect(screen.getByText("담당 및 진행")).toBeDefined();
  });
});
