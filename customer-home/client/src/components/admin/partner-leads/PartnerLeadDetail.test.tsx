// @vitest-environment jsdom
import React from "react";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { PartnerLeadDetailPanel, type DetailData } from "./PartnerLeadDetailPanel";

const mockUnmaskMutate = vi.fn();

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
          data: { role: "manager", name: "관리자" },
          isLoading: false,
        }),
      },
    },
    partnerAdmin: {
      partnerDocsView: { useQuery: () => ({ data: [], isLoading: false, isError: false }) },
      reviewPartnerDoc: { useMutation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }) },
    },
    adminOps: {
      unmaskConsultationPhone: {
        useMutation: (opts?: any) => ({
          mutate: (args: any) => {
            mockUnmaskMutate(args);
            opts?.onSuccess?.({ phone: "010-9999-8888" });
          },
          isPending: false,
        }),
      },
    },
  },
}));

const mockLeadDetail: DetailData = {
  lead: {
    id: "lead-partner-101",
    name: "이순신",
    phone: "010-****-7777",
    status: "new",
    priority: "high",
    partnerApprovalStatus: "pending",
    region: "서울 강남구",
    preferredTime: "18:00",
    preferredTimeSlot: "저녁",
    preferredContactMethod: "전화",
    createdAt: "2026-10-19T10:00:00Z",
  },
  notes: [],
  events: [],
};

describe("PartnerLeadDetail Drawer & Actions (SJ5)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("1. 서랍 열림: role='dialog' 및 장팀장렌탈 활동 승인 문구 표시, enc:v1 없음", () => {
    const { container } = render(
      <PartnerLeadDetailPanel
        selectedId="lead-partner-101"
        detailData={mockLeadDetail}
        isLoading={false}
        isError={false}
        onRefetch={vi.fn()}
        isApproving={false}
        isRejecting={false}
        isAddingNote={false}
        onUpdateLead={vi.fn()}
        onApprovePartner={vi.fn()}
        onRejectPartner={vi.fn()}
        note=""
        setNote={vi.fn()}
        onAddNote={vi.fn()}
        isManagerOrAbove={true}
        onClose={vi.fn()}
      />
    );

    const dialog = screen.getByRole("dialog");
    expect(dialog).toBeDefined();
    expect(container.querySelector(".admin-drawer-panel")).toBeDefined();
    expect(screen.getByText("장팀장렌탈 활동 승인")).toBeDefined();
    expect(container.innerHTML).not.toContain("enc:v1");
  });

  it("2. ESC 키 입력 시 onClose 콜백 호출", () => {
    const handleClose = vi.fn();
    render(
      <PartnerLeadDetailPanel
        selectedId="lead-partner-101"
        detailData={mockLeadDetail}
        isLoading={false}
        isError={false}
        onRefetch={vi.fn()}
        isApproving={false}
        isRejecting={false}
        isAddingNote={false}
        onUpdateLead={vi.fn()}
        onApprovePartner={vi.fn()}
        onRejectPartner={vi.fn()}
        note=""
        setNote={vi.fn()}
        onAddNote={vi.fn()}
        onClose={handleClose}
      />
    );

    fireEvent.keyDown(window, { key: "Escape", code: "Escape" });
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it("3. [번호 보기] 클릭 시 장팀장렌탈 전용 사유 4개 표시 (고객용 '렌탈 상담 통화' 없음)", () => {
    render(
      <PartnerLeadDetailPanel
        selectedId="lead-partner-101"
        detailData={mockLeadDetail}
        isLoading={false}
        isError={false}
        onRefetch={vi.fn()}
        isApproving={false}
        isRejecting={false}
        isAddingNote={false}
        onUpdateLead={vi.fn()}
        onApprovePartner={vi.fn()}
        onRejectPartner={vi.fn()}
        note=""
        setNote={vi.fn()}
        onAddNote={vi.fn()}
      />
    );

    const viewPhoneBtn = screen.getByText("번호 보기");
    fireEvent.click(viewPhoneBtn);

    expect(screen.getByText(/장팀장렌탈 지원 안내 통화/)).toBeDefined();
    expect(screen.getByText(/면접·상담 일정 조율/)).toBeDefined();
    expect(screen.getByText(/승인·추천 코드 안내/)).toBeDefined();
    expect(screen.getByText(/정산·세무 안내/)).toBeDefined();

    // 고객 렌탈용 사유는 없어야 함
    expect(screen.queryByText(/렌탈 상담 통화/)).toBeNull();
  });

  it("4. 사유 클릭 시 unmask mutate 1회 호출, 응답 번호 표시 및 tel: 링크 href 일치", () => {
    render(
      <PartnerLeadDetailPanel
        selectedId="lead-partner-101"
        detailData={mockLeadDetail}
        isLoading={false}
        isError={false}
        onRefetch={vi.fn()}
        isApproving={false}
        isRejecting={false}
        isAddingNote={false}
        onUpdateLead={vi.fn()}
        onApprovePartner={vi.fn()}
        onRejectPartner={vi.fn()}
        note=""
        setNote={vi.fn()}
        onAddNote={vi.fn()}
      />
    );

    const viewPhoneBtn = screen.getByText("번호 보기");
    fireEvent.click(viewPhoneBtn);

    const reasonItem = screen.getByText(/장팀장렌탈 지원 안내 통화/);
    fireEvent.click(reasonItem);

    expect(mockUnmaskMutate).toHaveBeenCalledTimes(1);
    expect(mockUnmaskMutate).toHaveBeenCalledWith(
      expect.objectContaining({ consultationId: "lead-partner-101" })
    );

    // 응답 번호 표시 확인
    expect(screen.getByText("010-9999-8888")).toBeDefined();

    // tel: 링크 href 일치 확인
    const callLink = screen.getByRole("link", { name: /전화 걸기/ });
    expect(callLink).toBeDefined();
    expect(callLink.getAttribute("href")).toBe("tel:01099998888");
  });
});
