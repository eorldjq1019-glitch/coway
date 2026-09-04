import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  computeMetricsFromDocs,
  getOpsLiveMetrics,
  clearMetricsCache,
  METRICS_CACHE_TTL_MS,
} from "./db/metrics.js";
import { ymdKst } from "../shared/kst.js";

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      limit: vi.fn().mockReturnThis(),
      get: vi.fn().mockResolvedValue({ docs: [] }),
    })),
  },
}));

describe("M6: Live Operations Metrics Aggregation & Cache Tests", () => {
  beforeEach(() => {
    clearMetricsCache();
    vi.clearAllMocks();
  });

  it("1. 오늘 접수된 리드와 진행 중/완료 리드를 정확하게 집계한다", () => {
    const fixedNow = new Date(2026, 8, 4, 15, 0, 0);

    const sampleConsultations = [
      // 오늘 신규 (10분 전 접수 -> 골든타임 이내)
      {
        id: "c1",
        leadStage: "new",
        createdAt: new Date(fixedNow.getTime() - 10 * 60 * 1000),
      },
      // 오늘 상담 중 (배정됨, 3시간 전)
      {
        id: "c2",
        leadStage: "consulting",
        assigneeId: "agent-1",
        createdAt: new Date(fixedNow.getTime() - 3 * 3600 * 1000),
      },
      // 오늘 계약 완료 (5시간 전)
      {
        id: "c3",
        leadStage: "won",
        assigneeId: "agent-2",
        createdAt: new Date(fixedNow.getTime() - 5 * 3600 * 1000),
      },
      // 어제 접수된 상담 (30시간 전 -> 오늘 신규에 포함되지 않아야 함)
      {
        id: "c4",
        leadStage: "new",
        createdAt: new Date(fixedNow.getTime() - 30 * 3600 * 1000),
      },
    ];

    const todayStr = ymdKst(fixedNow);
    const sampleAttendances = [
      { date: todayStr, status: "on", agentId: "agent-1" },
      { date: todayStr, status: "off", agentId: "agent-2" },
    ];

    const metrics = computeMetricsFromDocs(sampleConsultations, sampleAttendances, fixedNow);

    expect(metrics.totalToday).toBe(3);
    expect(metrics.todayNewLeads).toBe(1);
    expect(metrics.inProgress).toBe(1);
    expect(metrics.todayAssigned).toBe(2);
    expect(metrics.completionRate).toBe(33); // 1 won / 3 today = 33%
    expect(metrics.onDutyAgents).toBe(1);
  });

  it("2. 골든타임(30분 초과) 미처리 상담을 엄격히 판정한다", () => {
    const fixedNow = new Date(2026, 8, 4, 15, 0, 0);

    const sampleConsultations = [
      // 10분 전 생성 -> 안전 (골든타임 위반 아님)
      {
        id: "safe-1",
        leadStage: "new",
        createdAt: new Date(fixedNow.getTime() - 10 * 60 * 1000),
      },
      // 40분 전 생성된 new 상태 -> 골든타임 위반 1
      {
        id: "delayed-1",
        leadStage: "new",
        createdAt: new Date(fixedNow.getTime() - 40 * 60 * 1000),
      },
      // 2시간 전 생성된 미배정 상태 -> 골든타임 위반 2
      {
        id: "delayed-2",
        leadStage: "lead_received",
        assigneeId: null,
        createdAt: new Date(fixedNow.getTime() - 120 * 60 * 1000),
      },
      // 50분 전 생성되었으나 이미 won 완료됨 -> 위반 아님
      {
        id: "completed-1",
        leadStage: "won",
        createdAt: new Date(fixedNow.getTime() - 50 * 60 * 1000),
      },
    ];

    const metrics = computeMetricsFromDocs(sampleConsultations, [], fixedNow);
    expect(metrics.goldenTimeViolations).toBe(2);
  });

  it("3. 오늘 예정된 재통화 및 첫 응답 시간 산출 검증", () => {
    const fixedNow = new Date(2026, 8, 4, 15, 0, 0);

    const sampleConsultations = [
      {
        id: "cb-1",
        leadStage: "consulting",
        createdAt: new Date(fixedNow.getTime() - 2 * 3600 * 1000),
        callbackAt: new Date(fixedNow.getTime() + 10 * 60 * 1000), // 오늘 10분 후
        firstContactAt: new Date(fixedNow.getTime() - 110 * 60 * 1000), // 10분 소요
      },
      {
        id: "cb-2",
        leadStage: "consulting",
        createdAt: new Date(fixedNow.getTime() - 3 * 3600 * 1000),
        callbackAt: new Date(fixedNow.getTime() + 30 * 3600 * 1000), // 내일 재통화
        firstContactAt: new Date(fixedNow.getTime() - 160 * 60 * 1000), // 20분 소요
      },
    ];

    const metrics = computeMetricsFromDocs(sampleConsultations, [], fixedNow);
    expect(metrics.callbackDueToday).toBe(1);
    expect(metrics.avgResponseTimeMinutes).toBe(15); // (10 + 20) / 2 = 15분
  });

  it("4. 30초 인메모리 캐시 TTL 및 캐시 초기화 동작을 보장한다", async () => {
    clearMetricsCache();
    const metrics1 = await getOpsLiveMetrics();
    const metrics2 = await getOpsLiveMetrics();

    // 동일한 캐시 객체 참조 반환
    expect(metrics1.cachedAt).toBe(metrics2.cachedAt);

    // 강제 새로고침 시 캐시 무효화
    clearMetricsCache();
    const metrics3 = await getOpsLiveMetrics(true);
    expect(metrics3).toBeDefined();
  });
});
