import React from "react";
(globalThis as any).React = React;
import { renderToString } from "react-dom/server";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { ROLE_RANK } from "@shared/roles";
import { PartnerLeadDetailPanel, type DetailData } from "@/components/admin/partner-leads/PartnerLeadDetailPanel";

let mockUserRole = "agent";

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      partnerAdmin: { leadDetail: { invalidate: vi.fn() } },
    }),
    admin: {
      me: {
        useQuery: () => ({
          data: { role: mockUserRole },
          isLoading: false,
        }),
      },
    },
    partnerAdmin: {
      staffUsers: { useQuery: () => ({ data: [] }) },
      leadDetail: { useQuery: () => ({ data: null, isLoading: false, isError: false }) },
      updateLead: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      addLeadNote: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      approvePartner: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      rejectPartner: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
    adminOps: {
      unmaskConsultationPhone: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
  },
}));

vi.mock("@/hooks/useLeadInbox", () => ({
  useLeadInbox: () => ({ leads: [], refetch: vi.fn() }),
}));

vi.mock("@/components/admin/ComplianceFlags", () => ({
  ComplianceFlags: () => <div data-testid="compliance-flags" />,
}));

vi.mock("@/components/admin/ApplicantKanban", () => ({
  ApplicantKanban: () => <div data-testid="applicant-kanban" />,
}));

vi.mock("./AdminShell", () => ({
  default: ({ children }: any) => <div data-testid="admin-shell">{children}</div>,
}));

import AdminPartnerLeads from "./AdminPartnerLeads";

const mockLeadDetail: DetailData = {
  lead: {
    id: "lead-test-1",
    name: "지원자 홍길동",
    phone: "010-1234-5678",
    status: "new",
    priority: "normal",
    partnerApprovalStatus: "pending",
  },
  notes: [],
  events: [],
};

describe("AdminPartnerLeads & PartnerLeadDetailPanel M6 Permission Tests", () => {
  beforeEach(() => {
    mockUserRole = "agent";
  });

  it("1. M6 agent: 승인/거절 버튼 미표시 (rank 1 < 2)", () => {
    const isManagerOrAbove = (ROLE_RANK["agent"] ?? 0) >= (ROLE_RANK.manager ?? 2);
    expect(isManagerOrAbove).toBe(false);

    const html = renderToString(
      <PartnerLeadDetailPanel
        selectedId="lead-test-1"
        detailData={mockLeadDetail}
        isLoading={false}
        isError={false}
        onRefetch={vi.fn()}
        isApproving={false}
        isRejecting={false}
        isAddingNote={false}
        isCreatingSurvey={false}
        onUpdateLead={vi.fn()}
        onApprovePartner={vi.fn()}
        onRejectPartner={vi.fn()}
        onCreateSurvey={vi.fn()}
        note=""
        setNote={vi.fn()}
        onAddNote={vi.fn()}
        isManagerOrAbove={isManagerOrAbove}
      />
    );
    expect(html).not.toContain("btn-approve");
    expect(html).not.toContain("btn-reject");
    expect(html).not.toContain("정식 파트너 승인");
  });

  it("2. M6 branch_manager: 승인/거절 버튼 표시 (rank 3 >= 2)", () => {
    const isManagerOrAbove = (ROLE_RANK["branch_manager"] ?? 0) >= (ROLE_RANK.manager ?? 2);
    expect(isManagerOrAbove).toBe(true);

    const html = renderToString(
      <PartnerLeadDetailPanel
        selectedId="lead-test-1"
        detailData={mockLeadDetail}
        isLoading={false}
        isError={false}
        onRefetch={vi.fn()}
        isApproving={false}
        isRejecting={false}
        isAddingNote={false}
        isCreatingSurvey={false}
        onUpdateLead={vi.fn()}
        onApprovePartner={vi.fn()}
        onRejectPartner={vi.fn()}
        onCreateSurvey={vi.fn()}
        note=""
        setNote={vi.fn()}
        onAddNote={vi.fn()}
        isManagerOrAbove={isManagerOrAbove}
      />
    );
    expect(html).toContain("btn-approve");
    expect(html).toContain("btn-reject");
    expect(html).toContain("정식 파트너 승인");
  });

  it("3. M6 manager: 승인/거절 버튼 표시 (rank 2 >= 2)", () => {
    const isManagerOrAbove = (ROLE_RANK["manager"] ?? 0) >= (ROLE_RANK.manager ?? 2);
    expect(isManagerOrAbove).toBe(true);

    const html = renderToString(
      <PartnerLeadDetailPanel
        selectedId="lead-test-1"
        detailData={mockLeadDetail}
        isLoading={false}
        isError={false}
        onRefetch={vi.fn()}
        isApproving={false}
        isRejecting={false}
        isAddingNote={false}
        isCreatingSurvey={false}
        onUpdateLead={vi.fn()}
        onApprovePartner={vi.fn()}
        onRejectPartner={vi.fn()}
        onCreateSurvey={vi.fn()}
        note=""
        setNote={vi.fn()}
        onAddNote={vi.fn()}
        isManagerOrAbove={isManagerOrAbove}
      />
    );
    expect(html).toContain("btn-approve");
    expect(html).toContain("btn-reject");
    expect(html).toContain("정식 파트너 승인");
  });

  it("4. AdminPartnerLeads 페이지 정상 마운트 검증", () => {
    mockUserRole = "branch_manager";
    const html = renderToString(<AdminPartnerLeads />);
    expect(html).toContain("지점 세컨드잡 지원서");
    expect(html).toContain("세컨드잡 지원자 관리");
  });
});
