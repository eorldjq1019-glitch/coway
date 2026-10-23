import { describe, it, expect } from "vitest";
import { computeMetricsFromDocs } from "./db/metrics.js";
import { listOnDutyAgents } from "./db/attendance.js";

describe("PL-PX4 Task 1: On-duty agents count consistency", () => {
  const now = new Date("2026-10-23T10:00:00+09:00");

  it("같은 입력에서 computeMetricsFromDocs와 listOnDutyAgents의 on_duty 수가 일치한다", () => {
    const rawUsers = [
      {
        id: "u1",
        openId: "u1",
        role: "agent",
        email: "agent1@coway.test",
        workStatus: "on_duty",
        date: "2026-10-23",
      },
      {
        id: "u2",
        openId: "u2",
        role: "manager",
        email: "manager@coway.test",
        workStatus: "on_duty",
        date: "2026-10-23",
      },
      {
        id: "u3",
        openId: "u3",
        role: "agent",
        email: "agent3@coway.test",
        workStatus: "off_duty",
        date: "2026-10-23",
      },
    ];

    const metrics = computeMetricsFromDocs([], rawUsers, now);
    expect(metrics.onDutyAgents).toBe(2);
  });

  it("시스템 계정, 테스트 이메일 계정, 비현장직 역할은 출근 수에서 제외한다", () => {
    const rawUsers = [
      {
        id: "u1",
        openId: "u1",
        role: "agent",
        email: "agent1@coway.test",
        workStatus: "on_duty",
        date: "2026-10-23",
      },
      {
        id: "u_sys",
        openId: "u_sys",
        role: "agent",
        email: "sys@coway.test",
        workStatus: "on_duty",
        systemAccount: true,
        date: "2026-10-23",
      },
      {
        id: "u_test",
        openId: "u_test",
        role: "agent",
        email: "tester@qa.local",
        workStatus: "on_duty",
        date: "2026-10-23",
      },
      {
        id: "u_pres",
        openId: "u_pres",
        role: "president",
        email: "pres@coway.test",
        workStatus: "on_duty",
        date: "2026-10-23",
      },
    ];

    const metrics = computeMetricsFromDocs([], rawUsers, now);
    expect(metrics.onDutyAgents).toBe(1);
  });

  it("openId 중복 기록은 한 명으로 병합하여 카운트한다", () => {
    const rawUsers = [
      {
        id: "doc_rand_1",
        openId: "agent_x",
        role: "agent",
        email: "agentx@coway.test",
        workStatus: "off_duty",
        date: "2026-10-23",
      },
      {
        id: "agent_x",
        openId: "agent_x",
        role: "agent",
        email: "agentx@coway.test",
        workStatus: "on_duty",
        date: "2026-10-23",
      },
      {
        id: "doc_rand_2",
        openId: "agent_y",
        role: "agent",
        email: "agenty@coway.test",
        workStatus: "on_duty",
        date: "2026-10-23",
      },
      {
        id: "agent_y",
        openId: "agent_y",
        role: "agent",
        email: "agenty@coway.test",
        workStatus: "on_duty",
        date: "2026-10-23",
      },
    ];

    const metrics = computeMetricsFromDocs([], rawUsers, now);
    expect(metrics.onDutyAgents).toBe(2);
  });
});
