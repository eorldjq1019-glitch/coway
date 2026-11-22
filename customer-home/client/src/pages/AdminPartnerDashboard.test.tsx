// @vitest-environment jsdom
import React from "react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import type { ReactNode } from "react";
import AdminPartnerDashboard from "./AdminPartnerDashboard";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { addDays, daysBetween, kstTodayYmd, requestRange } from "@/components/admin/partner-dashboard/trendBuckets";

const mockSetLocation = vi.fn();
const mockRefetch = vi.fn();
let mockQueryResult: {
  data?: unknown;
  isLoading: boolean;
  isError: boolean;
  isFetching: boolean;
  refetch: () => void;
};
let mockSeriesResult: { data?: unknown; isLoading: boolean; isError: boolean };

function makeSeries(branchOnly = false) {
  const today = kstTodayYmd();
  const req = requestRange("day", today, { from: addDays(today, -13), to: today });
  const n = daysBetween(req.from, req.to) + 1;
  const days = Array.from({ length: n }, (_, i) => addDays(req.from, i));
  const z = () => new Array<number>(n).fill(0);
  return {
    days,
    visit: branchOnly ? null : z(),
    start: branchOnly ? null : z(),
    recv: z(),
    ok: z(),
    sources: [{ label: "인스타그램", counts: z() }],
    truncated: false,
    analyticsTruncated: false,
  };
}

vi.mock("wouter", () => ({
  useLocation: () => ["/admin/partner-dashboard", mockSetLocation],
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    partnerAdmin: {
      dashboardSummary: {
        useQuery: () => mockQueryResult,
      },
      dashboardSeries: {
        useQuery: () => mockSeriesResult,
      },
    },
  },
}));

vi.mock("./AdminShell", () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/components/ExperienceState", () => ({
  ExperienceState: ({ title, actionLabel, onAction }: { title: string; actionLabel?: string; onAction?: () => void }) => (
    <div>
      <span>{title}</span>
      {actionLabel ? <button type="button" onClick={onAction}>{actionLabel}</button> : null}
    </div>
  ),
}));

afterEach(() => {
  cleanup();
});

function makeData(overrides: Record<string, unknown> = {}) {
  return {
    todayNew: 2,
    weekNew: 5,
    notContacted: 1,
    oldestWaitingAt: new Date(Date.now() - 2 * 3600_000).toISOString(),
    approvalPending: 3,
    docsPending: 1,
    activeApplicants: 10,
    approvedThisMonth: 4,
    waiting: [
      {
        id: "w1",
        maskedName: "테*트",
        step: "not_contacted",
        createdAt: new Date(Date.now() - 2 * 3600_000).toISOString(),
        nextFollowUpAt: null,
      },
    ],
    approved30: 4,
    sources30: [{ label: "네이버", count: 3 }],
    sourcesTotal: 3,
    weekday: { thisWeek: [0, 1, 0, 0, 0, 0, 0], lastWeek: [0, 0, 0, 0, 0, 0, 0] },
    funnel30: { visitors: 100, applyStarts: 20, applySubmits: 10, approved: 4 },
    contentUpdatedAt: null,
    activeCampaigns: 2,
    complianceOpen: 0,
    truncated: false,
    scope: "all",
    generatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("AdminPartnerDashboard", () => {
  beforeEach(() => {
    mockSetLocation.mockReset();
    mockRefetch.mockReset();
    mockQueryResult = {
      data: makeData(),
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: mockRefetch,
    };
    mockSeriesResult = { data: makeSeries(), isLoading: false, isError: false };
  });

  it("(1) KPI 카드 제목과 숫자가 보인다", () => {
    render(<AdminPartnerDashboard />);
    expect(screen.getByText("오늘 새 지원")).toBeTruthy();
    expect(screen.getByText("아직 연락 안 함")).toBeTruthy();
    expect(screen.getByText("서류·승인 대기")).toBeTruthy();
    expect(screen.getByText("활동 중 지원자")).toBeTruthy();
    expect(screen.getByText("10")).toBeTruthy();
  });

  it("(2) waiting 첫 줄 버튼을 누르면 /partner-leads?id=w1 로 이동한다", () => {
    render(<AdminPartnerDashboard />);
    const btn = screen.getByRole("button", { name: /테\*트/ });
    fireEvent.click(btn);
    expect(mockSetLocation).toHaveBeenCalledWith(expect.stringContaining("/partner-leads?id=w1"));
  });

  it("(3) 추이 숫자에 방문이 없으면(지점 권한) '전체 권한에서만 보여요' 가 보인다", () => {
    mockQueryResult.data = makeData({
      funnel30: { visitors: null, applyStarts: null, applySubmits: null, approved: 4 },
    });
    mockSeriesResult = { data: makeSeries(true), isLoading: false, isError: false };
    render(<AdminPartnerDashboard />);
    expect(screen.getAllByText("전체 권한에서만 보여요").length).toBeGreaterThanOrEqual(1);
  });

  it("(4) waiting 이 비어 있으면 빈 상태 문구가 보인다", () => {
    mockQueryResult.data = makeData({ waiting: [] });
    render(<AdminPartnerDashboard />);
    expect(screen.getByText("처리 대기 지원자가 없어요.")).toBeTruthy();
  });

  it("(5) isError 면 재시도 버튼이 보인다", () => {
    mockQueryResult.isError = true;
    mockQueryResult.data = undefined;
    render(<AdminPartnerDashboard />);
    expect(screen.getByRole("button", { name: ADMIN_STATE_TEXT.retry })).toBeTruthy();
  });

  it("(6) truncated true 면 3000건 안내가 보인다", () => {
    mockQueryResult.data = makeData({ truncated: true });
    render(<AdminPartnerDashboard />);
    expect(screen.getByText("최근 3000건까지만 셌어요")).toBeTruthy();
  });

  it("(7) '기간' 버튼을 누르면 시작일·종료일 입력이 보인다", () => {
    render(<AdminPartnerDashboard />);
    fireEvent.click(screen.getByRole("button", { name: "기간" }));
    expect(screen.getByLabelText("시작일")).toBeTruthy();
    expect(screen.getByLabelText("종료일")).toBeTruthy();
  });

  it("(8) 지원 흐름 항목 체크를 누르면 꺼진다", () => {
    render(<AdminPartnerDashboard />);
    const box = screen.getByRole("checkbox", { name: /지원서 제출 완료/ }) as HTMLInputElement;
    expect(box.checked).toBe(true);
    fireEvent.click(box);
    expect(box.checked).toBe(false);
  });

  it("(9) 지원 흐름 묶음 체크를 누르면 4개가 모두 켜진다", () => {
    render(<AdminPartnerDashboard />);
    fireEvent.click(screen.getByRole("checkbox", { name: /^지원 흐름/ }));
    const visit = screen.getByRole("checkbox", { name: /지원 페이지 방문/ }) as HTMLInputElement;
    expect(visit.checked).toBe(true);
  });
});
