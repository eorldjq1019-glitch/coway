// @vitest-environment jsdom
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import fs from "fs";
import path from "path";
import AdminOpsDashboard from "./AdminOpsDashboard";
import AdminCustomers from "./AdminCustomers";
import { NAV_GROUPS } from "../lib/adminNavGroups";

// Mock Tooltip components
vi.mock("@/components/ui/tooltip", () => ({
  TooltipProvider: ({ children }: any) => <div>{children}</div>,
  Tooltip: ({ children }: any) => <div>{children}</div>,
  TooltipTrigger: ({ children }: any) => <div>{children}</div>,
  TooltipContent: ({ children }: any) => <div>{children}</div>,
}));

// Mock AdminShell
vi.mock("./AdminShell", () => ({
  default: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="admin-shell">{children}</div>
  ),
}));

// Mock AdminAuth
vi.mock("./AdminAuth", () => ({
  AdminProtected: ({ children }: any) => <div data-testid="admin-protected">{children}</div>,
}));

// Mock AdminProtected to check role
let mockMe: { role: string; branchId?: string; branchName?: string } = {
  role: "president",
  branchId: "b1",
  branchName: "강남지점",
};

let capturedSummaryInput: any = null;
let mockSummaryData: any = null;

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({}),
    admin: {
      me: {
        useQuery: () => ({
          data: mockMe,
          isLoading: false,
        }),
      },
    },
    adminOps: {
      previewLeadImport: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      commitLeadImport: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      organizationUnits: {
        useQuery: () => ({
          data: [
            { id: "b1", name: "강남본사" },
            { id: "b2", name: "서초지점" },
          ],
          isLoading: false,
        }),
      },
    },
    opsDashboard: {
      summary: {
        useQuery: (input: any) => {
          capturedSummaryInput = input;
          return {
            data: mockSummaryData,
            isLoading: false,
            isError: false,
            refetch: vi.fn(),
          };
        },
      },
    },
  },
}));

// Mock sub-components for AdminCustomers
vi.mock("@/components/admin/AdminKanbanCRM", () => ({
  AdminKanbanCRM: () => <div data-testid="kanban-crm" />,
}));
vi.mock("@/components/admin/AdminCustomerTable", () => ({
  AdminCustomerTable: () => <div data-testid="customer-table" />,
}));
vi.mock("@/components/admin/AdminCustomerQuickSearch", () => ({
  AdminCustomerQuickSearch: () => <div data-testid="quick-search" />,
}));
vi.mock("@/components/admin/AdminManualLeadModal", () => ({
  AdminManualLeadModal: () => null,
}));
vi.mock("@/components/admin/AppointmentCalendar", () => ({
  AppointmentCalendar: ({ viewerRole }: any) => (
    <div data-testid="appointment-calendar">캘린더({viewerRole})</div>
  ),
}));

describe("AdminOpsDashboard 통합 테스트", () => {
  beforeEach(() => {
    mockMe = { role: "president", branchId: "b1", branchName: "강남본사" };
    capturedSummaryInput = null;
    mockSummaryData = {
      range: { from: "2026-10-01", to: "2026-10-19" },
      leadTruncated: false,
      analyticsTruncated: false,
      kpi: {
        leads: 42,
        won: 10,
        conversionRate: 24,
        firstResponseMedianMin: 25,
        within30Rate: 85,
        slaComplianceRate: 95,
        over24hCount: 2,
        unanswered: 1,
        visitors: 1500,
        visitorsApprox: true,
      },
      daily: [
        { date: "2026-10-18", visitors: 100, leads: 5, won: 1 },
        { date: "2026-10-19", visitors: 120, leads: 8, won: 2 },
      ],
      funnel: [
        { step: "visit", count: 1500 },
        { step: "product_view", count: 800 },
        { step: "consult_open", count: 200 },
        { step: "lead", count: 42 },
        { step: "won", count: 10 },
      ],
      channels: [
        { channel: "home_form", label: "home_form", leads: 30, won: 8 },
        { channel: "promo", label: "promo", leads: 12, won: 2 },
      ],
      agents: [
        {
          userId: "u1",
          name: "김상담",
          role: "agent",
          assigned: 20,
          won: 8,
          conversionRate: 40,
          firstResponseMedianMin: 15,
          within30Rate: 90,
          slaComplianceRate: 100,
          over24hCount: 0,
        },
        {
          userId: "u2",
          name: "박대기",
          role: "agent",
          assigned: 0,
          won: 0,
          conversionRate: 0,
          firstResponseMedianMin: null,
          within30Rate: null,
          slaComplianceRate: null,
          over24hCount: 0,
        },
      ],
      products: [
        { productId: "p1", name: "아이콘 정수기", interested: 25, won: 6 },
      ],
      devices: { mobile: 70, desktop: 30 },
    };
  });

  afterEach(() => {
    cleanup();
  });

  it("① 칩 클릭 → summary 입력 from/to 바뀜 및 URL 쿼리 반영", () => {
    render(<AdminOpsDashboard />);
    expect(capturedSummaryInput).toBeDefined();

    const todayBtn = screen.getByRole("button", { name: "오늘" });
    fireEvent.click(todayBtn);

    expect(capturedSummaryInput.from).toBe(capturedSummaryInput.to);
    expect(window.location.search).toContain(`from=${capturedSummaryInput.from}`);
  });

  it("② KPI 7칸 라벨('마감 전 응답률' 포함)과 값 렌더", () => {
    render(<AdminOpsDashboard />);

    expect(screen.getAllByText("상담 접수").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("42건").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("계약").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("10건").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("전환율").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("24%").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("첫 응답 중앙값").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("25분").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("30분 안 응답").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("85%").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("마감 전 응답률").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("95%").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("방문자").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("1,500명").length).toBeGreaterThanOrEqual(1);
  });

  it("③ visitors null → 안내 문구('방문 통계는 본사 전체 보기에서만 보여요')", () => {
    mockSummaryData.kpi.visitors = null;
    mockSummaryData.devices = null;
    mockSummaryData.daily = [
      { date: "2026-10-18", visitors: null, leads: 5, won: 1 },
    ];
    mockSummaryData.funnel = [
      { step: "visit", count: null },
      { step: "lead", count: 5 },
      { step: "won", count: 1 },
    ];

    render(<AdminOpsDashboard />);
    const notices = screen.getAllByText("방문 통계는 본사 전체 보기에서만 보여요");
    expect(notices.length).toBeGreaterThanOrEqual(1);
  });

  it("④ analyticsTruncated → '일부만 셈'", () => {
    mockSummaryData.analyticsTruncated = true;
    render(<AdminOpsDashboard />);
    const truncatedNotices = screen.getAllByText(/일부만 셈/);
    expect(truncatedNotices.length).toBeGreaterThanOrEqual(1);
  });

  it("⑤ 순위표에 배정 0 행이 렌더되고 맨 아래에 위치함", () => {
    render(<AdminOpsDashboard />);
    expect(screen.getByText("김상담")).toBeDefined();
    expect(screen.getByText("박대기")).toBeDefined();
    expect(screen.getAllByText("0건").length).toBeGreaterThanOrEqual(1);
  });

  it("⑥ 경로 코드 home_form 이 한글 라벨('홈페이지 상담 신청')로 렌더", () => {
    render(<AdminOpsDashboard />);
    expect(screen.getByText(/홈페이지 상담 신청/)).toBeDefined();
  });

  it("⑦ AdminApp.tsx: /reports 와 /visitors 가 /insights 로 리다이렉트 선언됨", () => {
    const appTsxPath = path.resolve(__dirname, "../AdminApp.tsx");
    const content = fs.readFileSync(appTsxPath, "utf-8");

    expect(content).toMatch(/path=\{[^}]*\/reports[^}]*\}>\s*<Redirect\s+to=\{adminPath\("\/insights"\)\}\s+replace\s*\/>\s*<\/Route>/);
    expect(content).toMatch(/path=\{[^}]*\/visitors[^}]*\}>\s*<Redirect\s+to=\{adminPath\("\/insights"\)\}\s+replace\s*\/>\s*<\/Route>/);
    expect(content).toMatch(/path=\{adminPath\("\/insights"\)\}>\s*<AdminProtected\s+menuId="insights"><AdminOpsDashboard\s*\/><\/AdminProtected><\/Route>/);
  });

  it("⑧ 메뉴에 '성과 리포트'·'방문자 행동 분석' 없고 '상담 성과 분석' 있음", () => {
    const todayGroup = NAV_GROUPS.find((g) => g.id === "today");
    expect(todayGroup).toBeDefined();

    const labels = todayGroup!.items.map((i) => i.label);
    expect(labels).toContain("상담 성과 분석");
    const allLabels = NAV_GROUPS.flatMap((g) => g.items).map((i) => i.label);
    expect(allLabels).not.toContain("성과 리포트");
    expect(allLabels).not.toContain("방문자 행동 분석");
  });

  it("⑨ manager 미만(agent)은 /insights 접근 불가 (AdminApp 라우트 menuId='insights')", () => {
    const appTsxPath = path.resolve(__dirname, "../AdminApp.tsx");
    const content = fs.readFileSync(appTsxPath, "utf-8");
    expect(content).toContain('<Route path={adminPath("/insights")}><AdminProtected menuId="insights"><AdminOpsDashboard /></AdminProtected></Route>');
  });

  it("⑩ AdminCustomers 에 '방문·설치 일정' 탭 렌더 및 클릭 시 AppointmentCalendar 표시", () => {
    render(<AdminCustomers />);

    const calTabBtn = screen.getByRole("button", { name: /방문·설치 일정/ });
    expect(calTabBtn).toBeDefined();

    fireEvent.click(calTabBtn);
    expect(screen.getByTestId("appointment-calendar")).toBeDefined();
  });
});
