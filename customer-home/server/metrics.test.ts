import { describe, it, expect, vi, beforeEach } from "vitest";
import { computeMetricsFromDocs, getOpsLiveMetrics, clearMetricsCache } from "./db/metrics.js";
import { ymdKst } from "../shared/kst.js";
import type { BranchScope } from "../shared/branchScope.js";

const mockCollection = vi.fn((colName: string) => {
  let localBranchFilter: string[] | null = null;
  const queryObj: any = {
    where: vi.fn((field: string, op: string, val: any) => {
      if (field === "branchId" && op === "in") localBranchFilter = val;
      return queryObj;
    }),
    orderBy: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    count: vi.fn(() => ({ get: async () => ({ data: () => ({ count: 0 }) }) })),
    get: vi.fn().mockImplementation(async () => {
      if (colName === "consultationRequests") {
        if (!localBranchFilter) return { docs: Array(5).fill({ data: () => ({ leadStage: "new" }) }) };
        const count = localBranchFilter.includes("branch-A") ? 1 : localBranchFilter.includes("branch-B") ? 2 : 0;
        return { docs: Array(count).fill({ data: () => ({ leadStage: "new" }) }) };
      }
      return { docs: [] };
    }),
  };
  return queryObj;
});

vi.mock("./_core/firestore.js", () => ({ firestore: { collection: (name: string) => mockCollection(name) } }));

describe("M6: Live Operations Metrics Aggregation & Cache Tests", () => {
  beforeEach(() => {
    clearMetricsCache();
    vi.clearAllMocks();
  });

  it("1. 오늘 접수된 리드와 진행 중/완료 리드를 정확하게 집계한다 (KST 기준)", () => {
    const fixedNow = new Date("2026-09-04T15:00:00+09:00");
    const sampleConsultations = [
      { id: "c1", leadStage: "new", createdAt: new Date(fixedNow.getTime() - 10 * 60 * 1000) },
      { id: "c2", leadStage: "consulting", assigneeId: "agent-1", createdAt: new Date(fixedNow.getTime() - 3 * 3600 * 1000) },
      { id: "c3", leadStage: "won", assigneeId: "agent-2", createdAt: new Date(fixedNow.getTime() - 5 * 3600 * 1000) },
      { id: "c4", leadStage: "new", createdAt: new Date(fixedNow.getTime() - 30 * 3600 * 1000) },
    ];
    const sampleAttendances = [
      { date: ymdKst(fixedNow), status: "on", agentId: "agent-1" },
      { date: ymdKst(fixedNow), status: "off", agentId: "agent-2" },
    ];
    const metrics = computeMetricsFromDocs(sampleConsultations, sampleAttendances, fixedNow);
    expect(metrics.totalToday).toBe(3);
    expect(metrics.todayNewLeads).toBe(1);
    expect(metrics.inProgress).toBe(1);
    expect(metrics.todayAssigned).toBe(2);
    expect(metrics.completionRate).toBe(33);
    expect(metrics.onDutyAgents).toBe(1);
  });

  it("2. 골든타임(30분 초과) 미처리 상담을 엄격히 판정한다", () => {
    const fixedNow = new Date("2026-09-04T15:00:00+09:00");
    const sample = [
      { id: "safe-1", leadStage: "new", createdAt: new Date(fixedNow.getTime() - 10 * 60 * 1000) },
      { id: "delayed-1", leadStage: "new", createdAt: new Date(fixedNow.getTime() - 40 * 60 * 1000) },
      { id: "delayed-2", leadStage: "lead_received", assigneeId: null, createdAt: new Date(fixedNow.getTime() - 120 * 60 * 1000) },
      { id: "completed-1", leadStage: "won", createdAt: new Date(fixedNow.getTime() - 50 * 60 * 1000) },
    ];
    const metrics = computeMetricsFromDocs(sample, [], fixedNow);
    expect(metrics.goldenTimeViolations).toBe(2);
  });

  it("2b. DEF1: contract-sent·install-scheduled·installed·submitted-to-hq 단계도 계약 완료로 집계된다", () => {
    const fixedNow = new Date("2026-09-04T15:00:00+09:00");
    const sample = [
      { id: "c-sent", leadStage: "contract-sent", createdAt: fixedNow },
      { id: "c-sched", leadStage: "install-scheduled", createdAt: fixedNow },
      { id: "c-inst", leadStage: "installed", createdAt: fixedNow },
      { id: "c-hq", leadStage: "submitted-to-hq", createdAt: fixedNow },
    ];
    const metrics = computeMetricsFromDocs(sample, [], fixedNow);
    expect(metrics.totalToday).toBe(4);
    expect(metrics.completionRate).toBe(100);
    expect(metrics.goldenTimeViolations).toBe(0);
  });

  it("3. 오늘 예정된 재통화 및 첫 응답 시간 산출 검증", () => {
    const fixedNow = new Date("2026-09-04T15:00:00+09:00");
    const sample = [
      { id: "cb-1", leadStage: "consulting", createdAt: new Date(fixedNow.getTime() - 2 * 3600 * 1000), callbackAt: new Date(fixedNow.getTime() + 10 * 60 * 1000), firstContactAt: new Date(fixedNow.getTime() - 110 * 60 * 1000) },
      { id: "cb-2", leadStage: "consulting", createdAt: new Date(fixedNow.getTime() - 3 * 3600 * 1000), callbackAt: new Date(fixedNow.getTime() + 30 * 3600 * 1000), firstContactAt: new Date(fixedNow.getTime() - 160 * 60 * 1000) },
    ];
    const metrics = computeMetricsFromDocs(sample, [], fixedNow);
    expect(metrics.callbackDueToday).toBe(1);
    expect(metrics.avgResponseTimeMinutes).toBe(15);
  });

  it("4. KST 자정 경계 오늘 판정 검증", () => {
    const now = new Date("2026-09-29T15:30:00Z");
    const docs = [
      { id: "today-1", createdAt: "2026-09-29T15:10:00Z", leadStage: "new" },
      { id: "yesterday-1", createdAt: "2026-09-29T14:50:00Z", leadStage: "new" },
    ];
    const metrics = computeMetricsFromDocs(docs, [], now);
    expect(metrics.totalToday).toBe(1);
    expect(metrics.todayNewLeads).toBe(1);
  });

  it("5. 캐시 교차 방지 및 all/branch:* 캐시 격리 검증", async () => {
    const scopeA: BranchScope = { kind: "only", ids: ["branch-A"] };
    const scopeB: BranchScope = { kind: "only", ids: ["branch-B"] };
    const resA = await getOpsLiveMetrics(false, scopeA);
    const resB = await getOpsLiveMetrics(false, scopeB);
    const resAll = await getOpsLiveMetrics(false, { kind: "all" });

    expect(resA.todayNewLeads).toBe(1);
    expect(resB.todayNewLeads).toBe(2);
    expect(resAll.todayNewLeads).toBe(5);
    expect(resA.todayNewLeads).not.toBe(resB.todayNewLeads);
  });

  it("6. 빈 scope({kind:'only', ids:[]})는 Firestore 조회 없이 0 지표 반환", async () => {
    const emptyScope: BranchScope = { kind: "only", ids: [] };
    const res = await getOpsLiveMetrics(false, emptyScope);
    expect(res.totalToday).toBe(0);
    expect(mockCollection).not.toHaveBeenCalled();
  });

  it("7. 응답 데이터 부재 시 avgResponseTimeMinutes는 null", () => {
    const metrics = computeMetricsFromDocs([], []);
    expect(metrics.avgResponseTimeMinutes).toBeNull();
  });

  it("8. onDutyAgents는 오늘 날짜 출근자만 집계한다", () => {
    const now = new Date("2026-09-30T10:00:00+09:00");
    const attendances = [
      { date: "2026-09-30", status: "on_duty" },
      { date: "2026-09-29", status: "on_duty" },
      { date: "2026-09-30", status: "off" },
    ];
    const res = computeMetricsFromDocs([], attendances, now);
    expect(res.onDutyAgents).toBe(1);
  });

  it("9. 30초 캐시 TTL: 같은 스코프 재호출은 캐시 재사용, 강제 새로고침은 재조회", async () => {
    const { METRICS_CACHE_TTL_MS } = await import("./db/metrics.js");
    vi.useFakeTimers();
    try {
      clearMetricsCache();
      const baseTime = new Date("2026-09-30T10:00:00.000Z");
      vi.setSystemTime(baseTime);

      const calls0 = mockCollection.mock.calls.length;
      const first = await getOpsLiveMetrics(false, { kind: "all" });
      expect(mockCollection).toHaveBeenCalledTimes(calls0 + 4);

      // 같은 스코프 재호출: 캐시 재사용 검증 (cachedAt 동일, Firestore 추가 조회 없음)
      const second = await getOpsLiveMetrics(false, { kind: "all" });
      expect(second.cachedAt).toBe(first.cachedAt);
      expect(mockCollection).toHaveBeenCalledTimes(calls0 + 4);

      // 강제 새로고침(forceRefresh: true): Firestore 재조회
      const refreshed = await getOpsLiveMetrics(true, { kind: "all" });
      expect(mockCollection).toHaveBeenCalledTimes(calls0 + 8);

      // 30초(METRICS_CACHE_TTL_MS) 경과 후 같은 호출: 캐시 만료로 재조회
      vi.advanceTimersByTime(METRICS_CACHE_TTL_MS + 1000);
      const afterTtl = await getOpsLiveMetrics(false, { kind: "all" });
      expect(mockCollection).toHaveBeenCalledTimes(calls0 + 12);
    } finally {
      vi.useRealTimers();
    }
  });
});
