import { describe, it, expect, vi, beforeEach } from "vitest";

// Stores for Firestore mocks
let usersWhereCalls: any[] = [];
let leadWhereCalls: any[] = [];
let mockUserDocs: any[] = [];
let mockLeadDocs: any[] = [];

vi.mock("./_core/firestore.js", () => {
  const createQuery = (colName: string) => {
    const q: any = {
      where: vi.fn((...args: any[]) => {
        if (colName === "users") usersWhereCalls.push(args);
        if (colName === "consultationRequests") leadWhereCalls.push(args);
        return q;
      }),
      orderBy: vi.fn(() => q),
      limit: vi.fn(() => q),
      get: vi.fn(async () => {
        const source = colName === "users" ? mockUserDocs : mockLeadDocs;
        return {
          docs: source.map((d) => ({
            id: d.openId || d.id,
            data: () => d,
          })),
          size: source.length,
        };
      }),
    };
    return q;
  };

  return {
    firestore: {
      collection: vi.fn((colName: string) => createQuery(colName)),
    },
  };
});

// Mock analyticsSummary to prevent loading external summary
vi.mock("./db/analyticsSummary.js", () => ({
  loadAnalyticsSummary: vi.fn(async () => null),
  computeAnalyticsSummary: vi.fn(() => ({})),
}));

// Mock agentDailyStats
vi.mock("./db/agentDailyStats.js", () => ({
  getTodayCallCounts: vi.fn(async () => new Map<string, number>()),
  getMonthlyWonRevenue: vi.fn(async () => new Map<string, number>()),
}));

describe("PL-B5a-1: staffRoles.branchManager.test.ts", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    usersWhereCalls = [];
    leadWhereCalls = [];
    mockUserDocs = [];
    mockLeadDocs = [];

    const { clearAttendanceCache } = await import("./db/attendance.js");
    clearAttendanceCache();
    const { _resetOpsDashboardCacheForTests } = await import("./db/opsDashboardLoad.js");
    _resetOpsDashboardCacheForTests();
  });

  it("① 세 함수(listOnDutyAgents, loadOpsDashboardData, getReportsAnalytics) 각각 users 쿼리 목에 role in 이 branch_manager 를 포함하고, branchId 조건이 올바르게 걸린다", async () => {
    const { listOnDutyAgents } = await import("./db/attendance.js");
    const { loadOpsDashboardData } = await import("./db/opsDashboardLoad.js");
    const { getReportsAnalytics } = await import("./db/analyticsLeads.js");

    // 1. listOnDutyAgents with branchId
    usersWhereCalls = [];
    await listOnDutyAgents("gangnam");
    const attRoleCall = usersWhereCalls.find((c) => c[0] === "role" && c[1] === "in");
    expect(attRoleCall).toBeDefined();
    expect(attRoleCall[2]).toContain("branch_manager");
    expect(usersWhereCalls).toContainEqual(["branchId", "==", "gangnam"]);

    // 2. loadOpsDashboardData with branchId
    usersWhereCalls = [];
    await loadOpsDashboardData({
      branchId: "gangnam",
      fromStr: "2026-10-01",
      toStr: "2026-10-02",
      loadAnalytics: false,
    });
    const opsRoleCall = usersWhereCalls.find((c) => c[0] === "role" && c[1] === "in");
    expect(opsRoleCall).toBeDefined();
    expect(opsRoleCall[2]).toContain("branch_manager");
    expect(usersWhereCalls).toContainEqual(["branchId", "==", "gangnam"]);

    // 3. getReportsAnalytics with branchId
    usersWhereCalls = [];
    await getReportsAnalytics({ branchId: "gangnam" });
    const repRoleCall = usersWhereCalls.find((c) => c[0] === "role" && c[1] === "in");
    expect(repRoleCall).toBeDefined();
    expect(repRoleCall[2]).toContain("branch_manager");
    expect(usersWhereCalls).toContainEqual(["branchId", "==", "gangnam"]);
  });

  it("② 운영 대시보드 및 리포트 집계 결과에 지점장('김지점장')이 배정 2건으로 남고, 배정 0건 지점장도 행이 존재한다", async () => {
    const { computeOpsDashboard } = await import("./db/opsDashboard.js");
    const { computeAgentPerformanceMetrics } = await import("./db/analyticsLeads.js");

    const users = [
      { openId: "bm_kim", name: "김지점장", role: "branch_manager", branchId: "gangnam" },
      { openId: "bm_zero", name: "배정없는_지점장", role: "branch_manager", branchId: "gangnam" },
      { openId: "ag_lee", name: "이상담원", role: "agent", branchId: "gangnam" },
    ];

    const leads = [
      { id: "lead_1", assigneeId: "bm_kim", status: "new", createdAt: "2026-10-15T10:00:00+09:00" },
      { id: "lead_2", assigneeId: "bm_kim", leadStage: "won", createdAt: "2026-10-15T11:00:00+09:00" },
      { id: "lead_3", assigneeId: "ag_lee", leadStage: "won", createdAt: "2026-10-15T12:00:00+09:00" },
    ];

    // 운영 대시보드 순수 계산
    const opsRes = computeOpsDashboard({
      leads,
      users,
      range: { from: "2026-10-15", to: "2026-10-15" },
    });

    const kimOps = opsRes.agents.find((a) => a.userId === "bm_kim");
    expect(kimOps).toBeDefined();
    expect(kimOps?.name).toBe("김지점장");
    expect(kimOps?.assigned).toBe(2);

    const zeroOps = opsRes.agents.find((a) => a.userId === "bm_zero");
    expect(zeroOps).toBeDefined();
    expect(zeroOps?.name).toBe("배정없는_지점장");
    expect(zeroOps?.assigned).toBe(0);

    // 리포트 성능 지표 계산
    const perfRows = computeAgentPerformanceMetrics(leads, users);
    const kimPerf = perfRows.find((r) => r.agentId === "bm_kim");
    expect(kimPerf).toBeDefined();
    expect(kimPerf?.agentName).toBe("김지점장");
    expect(kimPerf?.assignedCount).toBe(2);

    const zeroPerf = perfRows.find((r) => r.agentId === "bm_zero");
    expect(zeroPerf).toBeDefined();
    expect(zeroPerf?.agentName).toBe("배정없는_지점장");
    expect(zeroPerf?.assignedCount).toBe(0);
  });

  it("③ 리포트를 강남 branchId 로 조회하면 부산 지점장·직원 행이 포함되지 않는다 (이름·이메일 미포함)", async () => {
    const { getReportsAnalytics } = await import("./db/analyticsLeads.js");

    // Mock DB queries so that when branchId == "gangnam" is applied, only gangnam users are returned
    mockUserDocs = [
      { openId: "bm_gangnam", name: "강남지점장", email: "gangnam_bm@coway.kr", role: "branch_manager", branchId: "gangnam" },
      { openId: "ag_gangnam", name: "강남상담원", email: "gangnam_ag@coway.kr", role: "agent", branchId: "gangnam" },
    ];
    mockLeadDocs = [];

    const result = await getReportsAnalytics({ branchId: "gangnam" });

    // Ensure the users query received branchId == gangnam filter
    expect(usersWhereCalls).toContainEqual(["branchId", "==", "gangnam"]);

    const agentNames = result.agentPerformance.map((a) => a.agentName);
    expect(agentNames).toContain("강남지점장");
    expect(agentNames).not.toContain("부산지점장");
    expect(agentNames).not.toContain("부산상담원");

    const jsonStr = JSON.stringify(result);
    expect(jsonStr).not.toContain("busan");
    expect(jsonStr).not.toContain("부산지점장");
    expect(jsonStr).not.toContain("부산상담원");
  });
});
