import { describe, it, expect, vi, beforeEach } from "vitest";
import type { OpsLiveMetrics } from "./db/metrics.js";
import type { BranchScope } from "../shared/branchScope.js";

const dummyMetrics: OpsLiveMetrics = {
  todayNewLeads: 0,
  inProgress: 0,
  goldenTimeViolations: 0,
  onDutyAgents: 0,
  completionRate: 0,
  todayAssigned: 0,
  totalToday: 0,
  callbackDueToday: 0,
  avgResponseTimeMinutes: null,
  cachedAt: "2026-09-30T00:00:00.000Z",
};

const mockGetOpsLiveMetrics = vi.fn(
  async (_forceRefresh?: boolean, _scope?: BranchScope): Promise<OpsLiveMetrics> => dummyMetrics
);

vi.mock("./db/metrics.js", () => ({
  getOpsLiveMetrics: (forceRefresh?: boolean, scope?: BranchScope) =>
    mockGetOpsLiveMetrics(forceRefresh, scope),
}));

import { adminOpsMetricsRouter } from "./routers/adminOpsMetrics.js";

describe("adminOpsMetricsRouter: role-based branchScope and forceRefresh parameter forwarding", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("(a) role 'president'는 branchId가 지정되어 있어도 scope: { kind: 'all' }로 전달된다", async () => {
    const caller = adminOpsMetricsRouter.createCaller({
      user: { openId: "pres-1", role: "president", branchId: "gangnam" },
    } as any);

    await caller.getLiveMetrics();

    expect(mockGetOpsLiveMetrics).toHaveBeenCalledTimes(1);
    expect(mockGetOpsLiveMetrics).toHaveBeenLastCalledWith(undefined, { kind: "all" });
  });

  it("(b) role 'agent', branchId 'gangnam'은 scope: { kind: 'only', ids: ['gangnam'] }로 전달된다", async () => {
    const caller = adminOpsMetricsRouter.createCaller({
      user: { openId: "agent-1", role: "agent", branchId: "gangnam" },
    } as any);

    await caller.getLiveMetrics();

    expect(mockGetOpsLiveMetrics).toHaveBeenCalledTimes(1);
    expect(mockGetOpsLiveMetrics).toHaveBeenLastCalledWith(undefined, {
      kind: "only",
      ids: ["gangnam"],
    });
  });

  it("(c) role 'agent', branchId가 없으면 scope: { kind: 'only', ids: [] }로 전달된다", async () => {
    const caller = adminOpsMetricsRouter.createCaller({
      user: { openId: "agent-no-branch", role: "agent", branchId: null },
    } as any);

    await caller.getLiveMetrics();

    expect(mockGetOpsLiveMetrics).toHaveBeenCalledTimes(1);
    expect(mockGetOpsLiveMetrics).toHaveBeenLastCalledWith(undefined, {
      kind: "only",
      ids: [],
    });
  });

  it("(d) input.forceRefresh: true가 getOpsLiveMetrics의 첫 번째 인자로 전달된다", async () => {
    const caller = adminOpsMetricsRouter.createCaller({
      user: { openId: "pres-1", role: "president" },
    } as any);

    await caller.getLiveMetrics({ forceRefresh: true });

    expect(mockGetOpsLiveMetrics).toHaveBeenCalledTimes(1);
    expect(mockGetOpsLiveMetrics).toHaveBeenLastCalledWith(true, { kind: "all" });
  });

  it("(e) 승인되지 않은 role(예: pending)은 agentProcedure에서 차단되어 getOpsLiveMetrics가 호출되지 않는다", async () => {
    const caller = adminOpsMetricsRouter.createCaller({
      user: { openId: "pending-user", role: "pending" },
    } as any);

    await expect(caller.getLiveMetrics()).rejects.toThrow(/승인 대기 중입니다/);
    expect(mockGetOpsLiveMetrics).not.toHaveBeenCalled();
  });
});
