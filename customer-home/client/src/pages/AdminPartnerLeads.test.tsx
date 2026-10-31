// @ts-ignore
import { JSDOM } from "jsdom";
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost" });
(globalThis as any).window = dom.window;
(globalThis as any).document = dom.window.document;
Object.defineProperty(dom.window.document, "oninput", { value: () => {}, configurable: true });
["HTMLElement", "HTMLInputElement", "HTMLButtonElement", "Element", "Node", "Event", "CustomEvent", "MouseEvent", "KeyboardEvent"]
  .forEach((k) => { (globalThis as any)[k] = (dom.window as any)[k]; });
if (typeof (globalThis as any).location === "undefined") {
  (globalThis as any).location = dom.window.location;
}

import React from "react";
(globalThis as any).React = React;
import { renderToString } from "react-dom/server";
import { describe, it, expect, vi, beforeEach, afterEach, beforeAll } from "vitest";
import { ROLE_RANK } from "@shared/roles";
import { PartnerLeadDetailPanel, type DetailData } from "@/components/admin/partner-leads/PartnerLeadDetailPanel";

let render: any, fireEvent: any, cleanup: any, within: any;
let screen: any;

let mockUserRole = "agent";
const mockExportMutate = vi.fn();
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
    consultationsExport: {
      exportCsv: {
        useMutation: (opts?: any) => ({
          mutate: (args: any) => {
            mockExportMutate(args);
            opts?.onSuccess?.({ csv: "mock-csv", fileName: "test.csv" });
          },
          isPending: false,
        }),
      },
    },
  },
}));

vi.mock("@/hooks/useLeadInbox", () => ({
  useLeadInbox: () => ({ leads: [], refetch: vi.fn() }),
}));

vi.mock("@/components/admin/ComplianceFlags", () => ({
  ComplianceFlags: () => <div data-testid="compliance-flags" />,
}));

vi.mock("./AdminShell", () => ({
  default: ({ children }: any) => <div data-testid="admin-shell">{children}</div>,
}));

vi.mock("@/components/admin/partner-leads/MaskingReasonModal", () => ({
  MaskingReasonModal: ({ open, onConfirm }: any) =>
    open ? (
      <div data-testid="masking-reason-modal">
        <button onClick={() => onConfirm("렌탈 상담 통화 진행")}>렌탈 상담 통화 진행</button>
      </div>
    ) : null,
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
  beforeAll(async () => {
    const rtl = await import("@testing-library/react");
    render = rtl.render;
    fireEvent = rtl.fireEvent;
    cleanup = rtl.cleanup;
    within = rtl.within;
    screen = {
      getByRole: (role: any, options?: any) => within(document.body).getByRole(role, options),
      getByText: (text: string | RegExp) => within(document.body).getByText(text),
      findByText: (text: string | RegExp) => within(document.body).findByText(text),
      queryByText: (text: string | RegExp) => within(document.body).queryByText(text),
      getByTestId: (id: string) => within(document.body).getByTestId(id),
      getByPlaceholderText: (text: string | RegExp) => within(document.body).getByPlaceholderText(text),
    };
  });

  beforeEach(() => {
    mockUserRole = "agent";
    mockExportMutate.mockClear();
    mockUnmaskMutate.mockClear();
    document.body.innerHTML = "<div id='root'></div>";
  });

  afterEach(() => {
    cleanup?.();
    document.body.innerHTML = "";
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
    expect(html).not.toContain("정식 승인");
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
    expect(html).toContain("정식 승인");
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
    expect(html).toContain("정식 승인");
  });

  it("4. AdminPartnerLeads 페이지 정상 마운트 검증", () => {
    mockUserRole = "branch_manager";
    const html = renderToString(<AdminPartnerLeads />);
    expect(html).toContain("지점 장팀장렌탈 지원서");
    expect(html).toContain("장팀장렌탈 지원자 관리");
  });

  it("5. 상세 패널에 enc:v1 없음·상태 '지원 중'·역할 '대표' 한글 표시", () => {
    const detailData: DetailData = {
      lead: {
        id: "lead-test-2",
        name: "김지원",
        phone: "010-****-1234",
        status: "new",
        priority: "normal",
      },
      notes: [],
      events: [],
    };
    const staffList = [{ id: "staff-1", name: "홍대표", role: "president" }];

    const html = renderToString(
      <PartnerLeadDetailPanel
        selectedId="lead-test-2"
        detailData={detailData}
        staffList={staffList}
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
      />
    );

    expect(html).not.toContain("enc:v1");
    expect(html).toContain("지원 중");
    expect(html).toContain("홍대표 (대표)");
  });

  it("6. 번호 보기 성공 응답 phone 이 화면에 보임", () => {
    const detailData: DetailData = {
      lead: {
        id: "lead-test-phone",
        name: "박고객",
        phone: "010-****-5678",
        status: "new",
        priority: "normal",
      },
      notes: [],
      events: [],
    };

    render(
      <PartnerLeadDetailPanel
        selectedId="lead-test-phone"
        detailData={detailData}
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
      />
    );

    expect(screen.getByText(/010-\*\*\*\*-5678/)).toBeDefined();

    const unmaskBtn = screen.getByText(/번호 보기/);
    fireEvent.click(unmaskBtn);

    const reasonOption = screen.getByText("렌탈 상담 통화 진행");
    fireEvent.click(reasonOption);

    expect(screen.getByText("010-9999-8888")).toBeDefined();
  });

  it("7. 이력 렌더: 상담 메모 및 상태 변경 이력이 표시됨", () => {
    const detailDataWithHistory: DetailData = {
      lead: {
        id: "lead-history-1",
        name: "이지원",
        phone: "010-****-9999",
        status: "contacted",
        priority: "high",
      },
      notes: [
        { id: "note-1", body: "첫 번째 상담 완료 메모", createdAt: "2026-10-19T09:00:00Z", authorName: "강상담" },
      ],
      events: [
        { id: "event-1", eventType: "lead_status_changed", detail: "신규 -> 상담진행 변경", createdAt: "2026-10-19T08:30:00Z" },
      ],
    };

    const html = renderToString(
      <PartnerLeadDetailPanel
        selectedId="lead-history-1"
        detailData={detailDataWithHistory}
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
      />
    );

    expect(html).toContain("첫 번째 상담 완료 메모");
    expect(html).toContain("강상담");
    expect(html).toContain("상담진행 변경");
  });

  it("8. 내보내기 버튼이 president 에게 보이고 클릭 시 source 'partner' 로 호출", () => {
    mockUserRole = "president";
    render(<AdminPartnerLeads />);

    const exportBtn = screen.getByTestId("admin-inbox-export-btn");
    expect(exportBtn).toBeDefined();

    fireEvent.click(exportBtn);

    const reasonInput = screen.getByPlaceholderText(/admin\.inbox\.exportReasonPlaceholder|사유/);
    fireEvent.change(reasonInput, { target: { value: "지점 파트너스 검토 및 정산 목적" } });

    const submitBtn = screen.getByTestId("admin-inbox-export-dialog-submit");
    fireEvent.click(submitBtn);

    expect(mockExportMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        source: "partner",
        reason: "지점 파트너스 검토 및 정산 목적",
      })
    );
  });
});
