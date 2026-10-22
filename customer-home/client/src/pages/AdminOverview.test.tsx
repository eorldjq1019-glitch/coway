// @vitest-environment jsdom
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import AdminOverview from "./AdminOverview";

let capturedDays: number | null = null;
let truncatedFlag = false;
const mockRefetchOverview = vi.fn();

vi.mock("./AdminShell", () => ({
  default: ({ children, title }: any) => (
    <div data-testid="admin-shell">
      <h1>{title}</h1>
      {children}
    </div>
  ),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    adminOpsMetrics: {
      getLiveMetrics: {
        useQuery: () => ({
          data: {
            todayNewLeads: 12,
            goldenTimeViolations: 3,
            inProgress: 7,
            onDutyAgents: 5,
          },
          isLoading: false,
          refetch: vi.fn(),
        }),
      },
    },
    overview: {
      summary: {
        useQuery: (input: { days: number }) => {
          capturedDays = input.days;
          return {
            data: {
              month: {
                contractCount: 42,
                contractMonthlyFee: 1450000,
                fromQuote: 38,
                fromPlan: 4,
                missing: 0,
                feeBasis: { total: 1450000, fromQuote: 38, fromPlan: 4, missing: 0 },
              },
              daily: [
                { date: "2026-10-20", leads: 10, contracts: 3 },
                { date: "2026-10-21", leads: 15, contracts: 5 },
              ],
              byBranch: [
                { branchId: "b1", branchName: "강남지점", leads: 20, contracts: 7 },
              ],
              funnel: null,
              truncated: truncatedFlag,
            },
            isLoading: false,
            refetch: mockRefetchOverview,
          };
        },
      },
    },
    adminOps: {
      consultationRequests: {
        useQuery: () => ({
          data: [
            {
              id: "lead-1",
              name: "홍길동",
              phone: "010-1234-5678",
              createdAt: new Date(Date.now() - 40 * 60 * 1000).toISOString(),
              leadStage: "new",
              branchName: "강남지점",
            },
          ],
          isLoading: false,
          refetch: vi.fn(),
        }),
      },
    },
  },
}));

describe("AdminOverview component tests", () => {
  beforeEach(() => {
    capturedDays = null;
    truncatedFlag = false;
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("카드 6개 제목이 모두 화면에 표시된다", () => {
    render(<AdminOverview />);

    expect(screen.getByText("오늘 신규 상담")).toBeDefined();
    expect(screen.getByText("30분 미응답")).toBeDefined();
    expect(screen.getByText("현재 진행")).toBeDefined();
    expect(screen.getByText("현재 근무")).toBeDefined();
    expect(screen.getByText("이번 달 계약")).toBeDefined();
    expect(screen.getByText("이번 달 계약 월 렌탈료")).toBeDefined();
  });

  it("기간 바꾸면 days 로 조회된다", () => {
    render(<AdminOverview />);
    expect(capturedDays).toBe(30);

    const btn7 = screen.getByRole("button", { name: "7일" });
    fireEvent.click(btn7);
    expect(capturedDays).toBe(7);

    const btn90 = screen.getByRole("button", { name: "90일" });
    fireEvent.click(btn90);
    expect(capturedDays).toBe(90);
  });

  it("375px 모바일 카드 그리드 클래스(grid-cols-2)가 적용되어 있다", () => {
    const { container } = render(<AdminOverview />);
    const grid = container.querySelector(".grid-cols-2");
    expect(grid).not.toBeNull();
  });
});

describe("AdminOverview truncated notice", () => {
  afterEach(() => { cleanup(); truncatedFlag = false; });
  it("truncated true 면 안내 문구를 보인다", () => {
    truncatedFlag = true;
    render(<AdminOverview />);
    expect(screen.getByText("최근 5,000건 기준으로 집계했어요")).toBeDefined();
  });
  it("truncated false 면 안내 문구가 없다", () => {
    render(<AdminOverview />);
    expect(screen.queryByText("최근 5,000건 기준으로 집계했어요")).toBeNull();
  });
});
