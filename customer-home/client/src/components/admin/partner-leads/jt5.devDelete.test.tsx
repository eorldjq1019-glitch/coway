// @vitest-environment jsdom
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { PartnerLeadDetailPanel, type DetailData } from "./PartnerLeadDetailPanel";

let mockRole: string | undefined = "super_admin";
let mockMeLoading = false;
const mockLeadJunkMutate = vi.fn();

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({ t: (k: string, opts?: any) => opts?.defaultValue ?? k }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      partnerAdmin: { leadDetail: { invalidate: vi.fn() } },
      leadInbox: { invalidate: vi.fn() },
      consultations: { invalidate: vi.fn() },
      leadSearch: { invalidate: vi.fn() },
      adminOps: { consultationRequests: { invalidate: vi.fn() } },
    }),
    admin: {
      me: {
        useQuery: () => ({
          data: mockRole ? { role: mockRole, name: "관리자" } : undefined,
          isLoading: mockMeLoading,
        }),
      },
    },
    leadJunk: {
      remove: {
        useMutation: () => ({
          mutate: (args: any, opts?: any) => {
            mockLeadJunkMutate(args);
            opts?.onSuccess?.({ ok: true, removed: 1, kept: 0 });
          },
          isPending: false,
        }),
      },
    },
    partnerAdmin: {
      partnerDocsView: { useQuery: () => ({ data: [], isLoading: false, isError: false }) },
      reviewPartnerDoc: { useMutation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }) },
    },
    adminOps: {
      unmaskConsultationPhone: {
        useMutation: () => ({
          mutate: vi.fn(),
          isPending: false,
        }),
      },
    },
  },
}));

const mockLeadDetail: DetailData = {
  lead: {
    id: "lead-partner-101",
    name: "홍길동",
    phone: "010-****-1234",
    status: "new",
    priority: "high",
    partnerApprovalStatus: "pending",
    region: "서울 강남구",
    createdAt: "2026-10-31T09:00:00Z",
  },
  notes: [],
  events: [],
};

const defaultProps = {
  selectedId: "lead-partner-101",
  detailData: mockLeadDetail,
  isLoading: false,
  isError: false,
  onRefetch: vi.fn(),
  isApproving: false,
  isRejecting: false,
  isAddingNote: false,
  onUpdateLead: vi.fn(),
  onApprovePartner: vi.fn(),
  onRejectPartner: vi.fn(),
  note: "",
  setNote: vi.fn(),
  onAddNote: vi.fn(),
  isManagerOrAbove: true,
  onClose: vi.fn(),
};

describe("PL-JT5: PartnerLeadDetailPanel dev delete button & dialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRole = "super_admin";
    mockMeLoading = false;
  });

  afterEach(() => {
    cleanup();
  });

  it("1. super_admin 이면 상세 창 머리줄에 삭제 버튼 노출되고, 클릭 시 LeadJunkDeleteDialog 가 열림", () => {
    render(<PartnerLeadDetailPanel {...defaultProps} />);
    const delBtn = screen.getByTestId("partner-lead-dev-delete");
    expect(delBtn).toBeDefined();

    // Dialog should not be open yet
    expect(screen.queryByRole("alertdialog")).toBeNull();

    fireEvent.click(delBtn);

    // Dialog is opened
    expect(screen.getByRole("alertdialog")).toBeDefined();
    expect(screen.getByText("테스트")).toBeDefined();
    expect(screen.getByText("접수 선택 삭제")).toBeDefined();
  });

  it("2. role 이 president, manager, agent 이거나 me 로딩 중이면 삭제 버튼 없음", () => {
    const roles = ["president", "manager", "agent"];
    for (const r of roles) {
      mockRole = r;
      mockMeLoading = false;
      const { unmount } = render(<PartnerLeadDetailPanel {...defaultProps} />);
      expect(screen.queryByTestId("partner-lead-dev-delete")).toBeNull();
      unmount();
    }

    // me is loading / undefined
    mockRole = undefined;
    mockMeLoading = true;
    const { unmount } = render(<PartnerLeadDetailPanel {...defaultProps} />);
    expect(screen.queryByTestId("partner-lead-dev-delete")).toBeNull();
    unmount();
  });

  it("3. selectedId 가 없으면 렌더되지 않고 버튼도 없음", () => {
    mockRole = "super_admin";
    render(<PartnerLeadDetailPanel {...defaultProps} selectedId={null} />);
    expect(screen.queryByTestId("partner-lead-dev-delete")).toBeNull();
  });

  it("4. 대화상자의 onDeleted 호출 시 onClose 1회 및 onRefetch 1회 호출됨", () => {
    const onClose = vi.fn();
    const onRefetch = vi.fn();
    render(<PartnerLeadDetailPanel {...defaultProps} onClose={onClose} onRefetch={onRefetch} />);

    fireEvent.click(screen.getByTestId("partner-lead-dev-delete"));

    // Select reason: test radio
    const testRadio = screen.getByDisplayValue("test");
    fireEvent.click(testRadio);

    // Click confirm delete button
    const confirmBtn = screen.getByTestId("lead-junk-confirm-btn");
    fireEvent.click(confirmBtn);

    expect(mockLeadJunkMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        ids: ["lead-partner-101"],
        reason: "test",
      })
    );
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onRefetch).toHaveBeenCalledTimes(1);
  });
});
