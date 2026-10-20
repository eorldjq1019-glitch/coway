// @vitest-environment jsdom
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { AdminKanbanCRM } from "./AdminKanbanCRM";

let inboxItems: any[] = [];
let mockBentoProps: any = null;

const mockLead = {
  id: "lead-kanban-1",
  name: "김철수",
  phone: "010-9999-8888",
  leadStage: "new",
  createdAt: new Date().toISOString(),
  preferredAt: new Date().toISOString(),
  source: { cta: "form" },
  planJson: { monthlyTotal: 34900 },
};

vi.mock("@/lib/trpc", () => ({
  trpc: {
    admin: {
      me: {
        useQuery: () => ({ data: { openId: "user-1" }, isLoading: false }),
      },
    },
  },
}));

vi.mock("@/hooks/useLeadInbox", () => ({
  useLeadInbox: () => ({
    items: inboxItems,
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
    updateStage: vi.fn(),
  }),
}));

vi.mock("./AdminBentoKpiGrid", () => ({
  AdminBentoKpiGrid: (props: any) => {
    mockBentoProps = props;
    return <div data-testid="mock-bento" />;
  },
}));

vi.mock("./AdminInboxExportButton", () => ({
  AdminInboxExportButton: () => <div data-testid="mock-export" />,
}));

vi.mock("./AdminLeadDateQuickBar", () => ({
  AdminLeadDateQuickBar: () => <div data-testid="mock-quick-bar" />,
}));

vi.mock("./ClaimLeadButton", () => ({
  ClaimLeadButton: () => <button type="button">선점</button>,
}));

beforeEach(() => {
  cleanup();
  inboxItems = [mockLead];
  mockBentoProps = null;
});

describe("AdminKanbanCRM", () => {
  it("카드에 draggable 속성이 설정된다", () => {
    const { container } = render(<AdminKanbanCRM />);
    const card = container.querySelector("[data-lead-card]");
    expect(card).not.toBeNull();
    expect(card?.getAttribute("draggable")).toBe("true");
  });

  it("제목에 '파이프라인' 대신 '상담 진행 현황'이 표시된다", () => {
    const { container } = render(<AdminKanbanCRM />);
    expect(screen.getByText(/상담 진행 현황/)).toBeDefined();
    expect(container.textContent).not.toContain("파이프라인");
  });

  it("출처 칩에 'form' 영문 대신 '신청서' 한글 라벨이 표시된다", () => {
    const { container } = render(<AdminKanbanCRM />);
    expect(screen.getByText("신청서")).toBeDefined();
    const chips = container.querySelectorAll("[data-source-chip]");
    expect(chips.length).toBeGreaterThan(0);
    expect(chips[0]?.textContent).toBe("신청서");
  });

  it("DEF1: contract-sent·install-scheduled·installed·submitted-to-hq 단계도 closedLeads(계약)로 집계", () => {
    const nowIso = new Date().toISOString();
    inboxItems = [
      { id: "c1", leadStage: "contract-sent", createdAt: nowIso },
      { id: "c2", leadStage: "install-scheduled", createdAt: nowIso },
      { id: "c3", leadStage: "installed", createdAt: nowIso },
      { id: "c4", leadStage: "submitted-to-hq", createdAt: nowIso },
      { id: "c5", leadStage: "new", createdAt: nowIso },
    ];
    render(<AdminKanbanCRM />);
    expect(mockBentoProps).toBeDefined();
    expect(mockBentoProps.totalLeads).toBe(5);
    expect(mockBentoProps.closedLeads).toBe(4);
  });
});
