import { describe, it, expect } from "vitest";
import {
  computeFunnelMetrics,
  computeAgentPerformanceMetrics,
} from "./db/analyticsLeads.js";

describe("M7: Lead Analytics & Funnel Calculations Test (DEF1)", () => {
  it("1. 4단계 퍼널 분석 시 단계별 전환율 및 이탈률을 정확히 산출한다 (설치 완료 단계 제외)", () => {
    const mockLeads = [
      // 신규에서 멈춤 (접수만)
      { id: "l1", leadStage: "new" },
      { id: "l2", leadStage: "new" },
      // 상담 접촉 단계
      { id: "l3", leadStage: "consulting" },
      { id: "l4", leadStage: "contact_attempt" },
      // 견적/사전진단 단계
      { id: "l5", leadStage: "quote_sent" },
      // 계약 체결 단계
      { id: "l6", leadStage: "won" },
      { id: "l7", leadStage: "contract_ready" },
      // 설치 단계 (계약 기준 포함)
      { id: "l8", leadStage: "installed", installedAt: new Date() },
    ];

    const funnel = computeFunnelMetrics(mockLeads);

    expect(funnel).toHaveLength(4);
    // 1단계: 접수 = 8건 (100%)
    expect(funnel[0].count).toBe(8);
    expect(funnel[0].conversionRate).toBe(100);
    expect(funnel[0].dropoffRate).toBe(0);

    // 2단계: 상담 접촉 = 6건 (l3~l8)
    expect(funnel[1].count).toBe(6);
    expect(funnel[1].conversionRate).toBe(75); // 6/8 = 75%
    expect(funnel[1].dropoffRate).toBe(25);    // (8-6)/8 = 25% 이탈

    // 3단계: 견적/진단 = 4건 (l5~l8)
    expect(funnel[2].count).toBe(4);
    expect(funnel[2].conversionRate).toBe(50); // 4/8 = 50%
    expect(funnel[2].dropoffRate).toBe(33);    // (6-4)/6 = 33% 이탈

    // 4단계: 계약 체결 = 3건 (l6, l7, l8)
    expect(funnel[3].count).toBe(3);
    expect(funnel[3].conversionRate).toBe(38); // 3/8 = 37.5% -> 38%
    expect(funnel[3].dropoffRate).toBe(25);    // (4-3)/4 = 25% 이탈
  });

  it("2. 상담원별 실적 지표(배정 건수, 계약 전환율, 평균 첫 응답, SLA 준수율) 산출 검증", () => {
    const baseTime = new Date("2026-09-03T09:00:00.000Z");

    const mockLeads = [
      // agent-1: 1건 계약, 1건 진행중. 응답시간: 10분(SLA 준수), 20분(SLA 준수)
      {
        id: "l1",
        assigneeId: "agent-1",
        leadStage: "won",
        createdAt: baseTime,
        firstContactAt: new Date(baseTime.getTime() + 10 * 60 * 1000), // 10분
      },
      {
        id: "l2",
        assigneeId: "agent-1",
        leadStage: "consulting",
        createdAt: baseTime,
        firstContactAt: new Date(baseTime.getTime() + 20 * 60 * 1000), // 20분
      },
      // agent-2: 1건 진행중. 응답시간: 45분(SLA 초과)
      {
        id: "l3",
        assigneeId: "agent-2",
        leadStage: "consulting",
        createdAt: baseTime,
        firstContactAt: new Date(baseTime.getTime() + 45 * 60 * 1000), // 45분
      },
    ];

    const mockUsers = [
      { openId: "agent-1", name: "최고상담원" },
      { openId: "agent-2", name: "신입상담원" },
    ];

    const performance = computeAgentPerformanceMetrics(mockLeads, mockUsers);

    expect(performance).toHaveLength(2);

    const agent1 = performance.find((p) => p.agentId === "agent-1");
    expect(agent1).toBeDefined();
    expect(agent1!.assignedCount).toBe(2);
    expect(agent1!.wonCount).toBe(1);
    expect(agent1!.conversionRate).toBe(50); // 1 / 2 = 50%
    expect(agent1!.avgResponseMinutes).toBe(15); // (10 + 20) / 2 = 15분
    expect(agent1!.slaComplianceRate).toBe(100); // 2건 모두 30분 이내 = 100%

    const agent2 = performance.find((p) => p.agentId === "agent-2");
    expect(agent2).toBeDefined();
    expect(agent2!.assignedCount).toBe(1);
    expect(agent2!.wonCount).toBe(0);
    expect(agent2!.conversionRate).toBe(0);
    expect(agent2!.avgResponseMinutes).toBe(45);
    expect(agent2!.slaComplianceRate).toBe(0); // 45분 > 30분 = 0%
  });

  it("3. 빈 데이터 처리 시 0 또는 안전한 기본값 반환", () => {
    const emptyFunnel = computeFunnelMetrics([]);
    expect(emptyFunnel).toHaveLength(4);
    expect(emptyFunnel[0].count).toBe(0);

    const emptyPerf = computeAgentPerformanceMetrics([], []);
    expect(emptyPerf).toHaveLength(0);
  });

  it("4. DEF1: contract-sent·install-scheduled·submitted-to-hq 단계도 퍼널 계약 체결로 집계", () => {
    const leads = [
      { id: "l1", leadStage: "contract-sent" },
      { id: "l2", leadStage: "install-scheduled" },
      { id: "l3", leadStage: "submitted-to-hq" },
    ];
    const funnel = computeFunnelMetrics(leads);
    expect(funnel).toHaveLength(4);
    expect(funnel[3].count).toBe(3);
    expect(funnel[3].conversionRate).toBe(100);
  });
});
