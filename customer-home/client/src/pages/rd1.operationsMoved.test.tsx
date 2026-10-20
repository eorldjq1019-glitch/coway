// @vitest-environment jsdom
import React from "react";
(globalThis as any).React = React;

import fs from "node:fs";
import path from "node:path";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";

const { mockNotes, mockState, mockOperationNotesQuery } = vi.hoisted(() => {
  const notes = [
    { id: "note-1", authorId: "agent-1", createdAt: new Date().toISOString(), body: "[URGENT] 긴급 정수기 누수 공지" },
    { id: "note-2", authorId: "agent-2", createdAt: new Date().toISOString(), body: "[IMPORTANT] 매트리스 케어 인계" },
    { id: "note-3", authorId: "agent-3", createdAt: new Date().toISOString(), body: "[NORMAL] 일반 업무 인계" },
  ];
  return {
    mockNotes: notes,
    mockState: { role: "president" as string | undefined },
    mockOperationNotesQuery: vi.fn(() => ({ data: notes })),
  };
});

afterEach(() => {
  cleanup();
  mockState.role = "president";
  mockOperationNotesQuery.mockClear();
});

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));


const mockTags = [
  { id: "tag-1", slug: "pet-care", label: "반려동물", active: 1 },
];

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      adminOps: {
        operationNotes: { invalidate: vi.fn() },
        tags: { invalidate: vi.fn() },
      },
      products: { adminList: { invalidate: vi.fn() } },
    }),
    admin: {
      me: { useQuery: () => ({ data: mockState.role ? { role: mockState.role, branchId: "b1" } : undefined }) },
      listAssignees: { useQuery: () => ({ data: [] }) },
    },
    adminOps: {
      organizationUnits: { useQuery: () => ({ data: [{ id: "b1", name: "본사", level: "hq", active: 1 }] }) },
      operationNotes: { useQuery: mockOperationNotesQuery },
      addOperationNote: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      acknowledgeOperationNote: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      updateOperationNote: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      deleteOperationNote: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      tags: { useQuery: () => ({ data: mockTags, isLoading: false, isError: false }) },
      createTag: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      updateTag: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      consultationRequests: { useQuery: () => ({ data: [] }) },
    },
    adminOpsMetrics: {
      getLiveMetrics: { useQuery: () => ({ data: null, isLoading: false, isError: false }) },
    },
    products: {
      adminList: { useQuery: () => ({ data: [{ id: "p1", name: "아이콘 정수기", model: "CP-1", category: "정수기", tags: ["pet-care"] }] }) },
      bulkUpdateTags: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
  },
}));

vi.mock("@/components/admin/NotificationBell", () => ({ NotificationBell: () => <div /> }));
vi.mock("@/components/admin/AgentStatusBar", () => ({ AgentStatusBar: () => <div /> }));
vi.mock("@/components/admin/AdminAgentRadarBoard", () => ({ AdminAgentRadarBoard: () => <div data-testid="radar-board" /> }));
vi.mock("@/components/admin/AdminDashboardLiveFeed", () => ({ AdminDashboardLiveFeed: () => <div data-testid="live-feed" /> }));
vi.mock("@/components/admin/AdminManualLeadModal", () => ({ AdminManualLeadModal: () => null }));
vi.mock("./AdminShell", () => ({
  default: ({ children }: any) => <div data-testid="admin-shell">{children}</div>,
}));

vi.mock("./AdminAuth", () => ({
  AdminProtected: ({ children }: any) => <>{children}</>,
}));
vi.mock("@/hooks/useLeadInbox", () => ({
  useLeadInbox: vi.fn(),
}));
vi.mock("@/hooks/useNewLeadAlert", () => ({
  useNewLeadAlert: () => ({ triggerAlert: vi.fn() }),
}));
vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({ t: (k: string) => k }),
}));

import AdminDashboard from "./AdminDashboard";
import { AdminHandoverNotes } from "@/components/admin/AdminHandoverNotes";
import { TagManagerContent } from "./AdminTagManager";

describe("RD1: 운영관제 화면 제거 및 기능 제자리 재배치", () => {
  it("AdminHandoverNotes: '지점 교대 인계·비상 공지' 제목과 긴급/중요/일반 색 배지가 렌더링된다", () => {
    render(<AdminHandoverNotes branchId="b1" />);
    expect(screen.getByText(/지점 교대 인계·비상 공지/)).toBeDefined();

    const badges = screen.getAllByTestId("priority-badge");
    expect(badges.length).toBe(3);
    expect(badges[0].textContent).toBe("긴급");
    expect(badges[1].textContent).toBe("중요");
    expect(badges[2].textContent).toBe("일반");
  });

  it("AdminDashboard: 소스 코드에 AdminHandoverNotes가 하단에 포함되어 있다", () => {
    const dashFile = path.resolve(__dirname, "AdminDashboard.tsx");
    const content = fs.readFileSync(dashFile, "utf-8");
    expect(content).toContain("AdminHandoverNotes");
    expect(content).toContain("<AdminHandoverNotes />");
  });

  it("AdminTagManager: [태그 사전]과 [제품에 일괄 적용] 두 탭이 존재하고 탭 전환 시 일괄 관리자가 렌더링된다", () => {
    render(<TagManagerContent withoutShell />);
    expect(screen.getByRole("button", { name: "태그 사전" })).toBeDefined();
    const bulkTab = screen.getByRole("button", { name: "제품에 일괄 적용" });
    expect(bulkTab).toBeDefined();

    // 초기 상태는 태그 사전 등록 폼 노출
    expect(screen.getByText("새 운영 태그 등록")).toBeDefined();

    // 제품에 일괄 적용 탭 클릭
    fireEvent.click(bulkTab);
    expect(screen.getByText("제품 태그 일괄 배치 관리자")).toBeDefined();
  });

  it("AdminApp: /operations 라우트가 대시보드(/)로 Redirect 되도록 설정되어 있다", () => {
    const appFile = path.resolve(__dirname, "../AdminApp.tsx");
    const content = fs.readFileSync(appFile, "utf-8");
    expect(content).toMatch(/path=\{ADMIN_BASE\s*\+\s*["']\/operations["']\}\s+component=\{[^}]*Redirect\s+to=\{adminPath\("\/"\)\}\s+replace/);
  });

  it("AdminDashboard: agent 역할일 때 인계 메모 카드가 렌더링되지 않고 operationNotes가 호출되지 않는다", () => {
    mockState.role = "agent";
    mockOperationNotesQuery.mockClear();

    render(<AdminDashboard />);

    expect(screen.queryByText(/지점 교대 인계·비상 공지/)).toBeNull();
    expect(mockOperationNotesQuery).not.toHaveBeenCalled();
  });

  it("AdminDashboard: manager 역할일 때 인계 메모 카드가 렌더링되고 operationNotes가 호출된다", () => {
    mockState.role = "manager";
    mockOperationNotesQuery.mockClear();

    render(<AdminDashboard />);

    expect(screen.getByText(/지점 교대 인계·비상 공지/)).toBeDefined();
    expect(mockOperationNotesQuery).toHaveBeenCalled();
  });
});
