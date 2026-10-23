// @vitest-environment jsdom
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { FunnelBars } from "./charts/FunnelBars";
import { GroupedBarChart } from "./charts/GroupedBarChart";
import { AdminProductCardGrid } from "./AdminProductCardGrid";
import { AdminUserPurgeRow } from "./AdminUserPurgeRow";

vi.mock("@/components/admin/MfaRecoveryPanel", () => ({
  MfaRecoveryPanel: () => <div data-testid="mfa-recovery" />,
}));

describe("PL-PX4 UI Component Tests", () => {
  afterEach(cleanup);

  it("Task 2: FunnelBars shows single notice when step count is null", () => {
    const funnelData = [
      { step: "visit", count: null },
      { step: "lead", count: 10 },
      { step: "won", count: 2 },
    ];
    render(<FunnelBars data={funnelData} />);
    const notices = screen.getAllByText("방문 통계는 본사 전체 보기에서만 보여요");
    expect(notices.length).toBe(1);
    expect(screen.getByText("—")).toBeDefined();
  });

  it("Task 3: GroupedBarChart shows '이 기간 데이터가 없습니다' when all values are 0", () => {
    const zeroData = [
      { label: "2026-10-20", leads: 0, contracts: 0 },
      { label: "2026-10-21", leads: 0, contracts: 0 },
    ];
    render(<GroupedBarChart data={zeroData} height={200} />);
    expect(screen.getByText("이 기간 데이터가 없습니다.")).toBeDefined();
  });

  it("Task 10: AdminUserPurgeRow hides delete button for president or current user", () => {
    const baseProps = {
      currentUserRole: "president",
      currentUserId: "pres_openid",
      currentUserBranchId: "b_gangnam",
      isPending: false,
      onUpdateName: vi.fn(),
      onSetRole: vi.fn(),
      onRequestConfirm: vi.fn(),
      onOpenPurge: vi.fn(),
      onOpenMerge: vi.fn(),
      onRefresh: vi.fn(),
    };

    const presUser: any = {
      id: "pres_openid",
      openId: "pres_openid",
      name: "대표님",
      role: "president",
      isPurged: false,
    };

    const { rerender } = render(<AdminUserPurgeRow {...baseProps} user={presUser} />);
    expect(screen.queryByRole("button", { name: /삭제/ })).toBeNull();

    const normalUser: any = {
      id: "agent_other",
      openId: "agent_other",
      name: "일반상담원",
      role: "agent",
      isPurged: false,
    };
    rerender(<AdminUserPurgeRow {...baseProps} user={normalUser} />);
    expect(screen.getByRole("button", { name: /삭제/ })).toBeDefined();
  });
});
