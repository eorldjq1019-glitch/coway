// @vitest-environment jsdom
import React from "react";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { PartnerBankAccountAdminCard } from "./PartnerBankAccountAdminCard";
import { PartnerLeadDetailPanel, type DetailData } from "./PartnerLeadDetailPanel";

let mockUserRole = "manager";
let mockBankData: any = { isRegistered: true, bankName: "국민은행", last4: "1234", maskedAccount: "***-1234", accountHolderMasked: "홍*동" };
let mockRevealAccount = "12345678901234";
const mockRevealMutateAsync = vi.fn();
const mockApproveMutateAsync = vi.fn();
const mockRejectMutateAsync = vi.fn();
const mockConfirmLegacyMutateAsync = vi.fn();

vi.mock("@/lib/i18n/useI18n", () => ({ useI18n: () => ({ t: (k: string, opts?: any) => opts?.defaultValue ?? k }) }));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({ partnerAdmin: { leadDetail: { invalidate: vi.fn() } } }),
    admin: { me: { useQuery: () => ({ data: { role: mockUserRole, name: "관리자" }, isLoading: false }) } },
    adminOps: { unmaskConsultationPhone: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) } },
    partnerAdmin: {
      bankAccountView: { useQuery: () => ({ data: mockBankData, isLoading: false, refetch: vi.fn() }) },
      revealBankAccount: {
        useMutation: () => ({
          mutateAsync: async (args: any) => {
            mockRevealMutateAsync(args);
            return { accountNumber: mockRevealAccount, bankName: "국민은행", last4: "1234" };
          },
          reset: vi.fn(),
          isPending: false,
        }),
      },
    },
    partnerBankApproval: {
      approve: {
        useMutation: (opts?: any) => ({
          mutateAsync: async (args: any) => {
            mockApproveMutateAsync(args);
            opts?.onSuccess?.();
            return { success: true };
          },
          isPending: false,
        }),
      },
      reject: {
        useMutation: (opts?: any) => ({
          mutateAsync: async (args: any) => {
            mockRejectMutateAsync(args);
            opts?.onSuccess?.();
            return { success: true };
          },
          isPending: false,
        }),
      },
      confirmLegacy: {
        useMutation: (opts?: any) => ({
          mutateAsync: async (args: any) => {
            mockConfirmLegacyMutateAsync(args);
            opts?.onSuccess?.();
            return { success: true };
          },
          isPending: false,
        }),
      },
    },
  },
}));

function makeDetailData(status: "pending" | "approved" | "rejected"): DetailData {
  return {
    lead: { id: "lead-test-1", name: "테스트리드", phone: "010-1234-5678", status: "lead", priority: "high", partnerApprovalStatus: status, createdAt: "2026-10-23T00:00:00Z" },
    notes: [], events: [],
  };
}

describe("PartnerBankAccountAdminCard & Panel controls integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUserRole = "manager";
    mockBankData = { isRegistered: true, bankName: "국민은행", last4: "1234", maskedAccount: "***-1234", accountHolderMasked: "홍*동" };
    vi.spyOn(window, "confirm").mockImplementation(() => true);
  });
  afterEach(() => { cleanup(); });

  it("1. 승인 전 회원 → 카드 없음 (null 렌더)", () => {
    const { container } = render(<PartnerBankAccountAdminCard partnerId="lead-test-1" isManagerOrAbove={true} approvalStatus="pending" />);
    expect(container.firstChild).toBeNull();
  });

  it("2. 승인 완료 + 미등록 → 미등록 안내 문구 표시", () => {
    mockBankData = { isRegistered: false };
    render(<PartnerBankAccountAdminCard partnerId="lead-test-1" isManagerOrAbove={true} approvalStatus="approved" />);
    expect(screen.getByText("정산 계좌")).toBeDefined();
    expect(screen.getByText("아직 정산 계좌를 등록하지 않았습니다 — 파트너 포털에서 등록합니다")).toBeDefined();
  });

  it("3. 승인 완료 + 팀장 → 계좌 마스킹 표시 및 '계좌 보기' 버튼 없음", () => {
    mockUserRole = "manager";
    render(<PartnerBankAccountAdminCard partnerId="lead-test-1" isManagerOrAbove={true} approvalStatus="approved" />);
    expect(screen.getByText(/국민은행 \*\*\*-1234/)).toBeDefined();
    expect(screen.getByText(/예금주 홍\*동/)).toBeDefined();
    expect(screen.queryByText("계좌 보기")).toBeNull();
  });

  it("4. 승인 완료 + 대표 → 확인 후 reveal 1회 호출 및 평문 표시", async () => {
    mockUserRole = "president";
    render(<PartnerBankAccountAdminCard partnerId="lead-test-1" isManagerOrAbove={true} approvalStatus="approved" />);
    fireEvent.click(screen.getByText("계좌 보기"));
    expect(window.confirm).toHaveBeenCalledTimes(1);
    await waitFor(() => { expect(mockRevealMutateAsync).toHaveBeenCalledWith({ partnerId: "lead-test-1" }); });
    expect(screen.getByText(/12345678901234/)).toBeDefined();
  });

  it("5. 승인 완료 + 대표 → 확인 취소 시 호출 0회", () => {
    mockUserRole = "president";
    vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<PartnerBankAccountAdminCard partnerId="lead-test-1" isManagerOrAbove={true} approvalStatus="approved" />);
    fireEvent.click(screen.getByText("계좌 보기"));
    expect(window.confirm).toHaveBeenCalledTimes(1);
    expect(mockRevealMutateAsync).not.toHaveBeenCalled();
    expect(screen.queryByText(/12345678901234/)).toBeNull();
  });

  it("6. Panel '담당 및 진행' 숨김: approved 면 ControlsSection 숨김, pending/rejected 면 표시", () => {
    const dummyProps = {
      isOpen: true, onClose: vi.fn(), selectedId: "lead-test-1", staffList: [],
      isLoading: false, isError: false,
      isApproving: false, isRejecting: false, onApprovePartner: vi.fn(), onRejectPartner: vi.fn(),
      onUpdateLead: vi.fn(), note: "", setNote: vi.fn(), isAddingNote: false, onAddNote: vi.fn(), onRefetch: vi.fn(),
    };
    const { rerender } = render(<PartnerLeadDetailPanel {...dummyProps} detailData={makeDetailData("approved")} />);
    expect(screen.queryByText("담당 및 진행")).toBeNull();

    rerender(<PartnerLeadDetailPanel {...dummyProps} detailData={makeDetailData("pending")} />);
    expect(screen.getByText("담당 및 진행")).toBeDefined();

    rerender(<PartnerLeadDetailPanel {...dummyProps} detailData={makeDetailData("rejected")} />);
    expect(screen.getByText("담당 및 진행")).toBeDefined();
  });

  it("7. pending 이 있으면 변경 요청 줄과 대표에게만 [승인]·[반려] 버튼 표시, 팀장에게는 버튼 없음", async () => {
    mockBankData = {
      isRegistered: true,
      bankName: "국민은행",
      last4: "1234",
      maskedAccount: "***-1234",
      accountHolderMasked: "홍*동",
      pending: {
        requestId: "req-pending-1",
        bankName: "우리은행",
        last4: "9876",
        maskedAccount: "***-9876",
        requestedAt: "2026-10-29T10:00:00Z",
      },
    };

    // 팀장 권한: 변경 요청 텍스트는 보이나 승인/반려 버튼은 없음
    mockUserRole = "manager";
    const { rerender } = render(
      <PartnerBankAccountAdminCard partnerId="lead-test-1" isManagerOrAbove={true} approvalStatus="approved" />
    );
    expect(screen.getByText(/변경 요청: 우리은행 \*\*\*-9876/)).toBeDefined();
    expect(screen.queryByText("승인")).toBeNull();
    expect(screen.queryByText("반려")).toBeNull();

    // 대표 권한: [승인], [반려] 버튼 있음
    mockUserRole = "president";
    rerender(
      <PartnerBankAccountAdminCard partnerId="lead-test-1" isManagerOrAbove={true} approvalStatus="approved" />
    );
    expect(screen.getByText("승인")).toBeDefined();
    expect(screen.getByText("반려")).toBeDefined();

    // 승인 클릭 시 확인 대화상자 + approve mutateAsync 호출
    vi.spyOn(window, "confirm").mockReturnValue(true);
    fireEvent.click(screen.getByText("승인"));
    expect(window.confirm).toHaveBeenCalledWith("이 계좌로 지급처를 바꿉니다");
    await waitFor(() => {
      expect(mockApproveMutateAsync).toHaveBeenCalledWith({
        partnerId: "lead-test-1",
        expectedRequestId: "req-pending-1",
      });
    });

    // 반려 클릭 시 확인 대화상자 + reject mutateAsync 호출
    fireEvent.click(screen.getByText("반려"));
    expect(window.confirm).toHaveBeenCalledWith("계좌 변경 요청을 반려하시겠습니까?");
    await waitFor(() => {
      expect(mockRejectMutateAsync).toHaveBeenCalledWith({
        partnerId: "lead-test-1",
        expectedRequestId: "req-pending-1",
      });
    });
  });
});
