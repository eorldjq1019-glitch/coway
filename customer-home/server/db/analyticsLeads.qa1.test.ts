import { describe, it, expect } from "vitest";
import { computeAgentPerformanceMetrics } from "./analyticsLeads.js";

describe("analyticsLeads.qa1 - computeAgentPerformanceMetrics QA/system user filtering", () => {
  it("filters out qa-system- accounts from users and excludes them from rankings even if assigned leads exist", () => {
    const users = [
      {
        id: "user-qa-agent",
        openId: "qa-system-agent",
        name: "QA 점검(상담원)",
        role: "agent",
      },
      {
        id: "user-qa-mgr",
        openId: "qa-system-manager",
        name: "QA 점검(지점장)",
        role: "manager",
      },
      {
        id: "user-normal-agent",
        openId: "agent-real-001",
        name: "정규 상담원",
        role: "agent",
      },
    ];

    const leads = [
      {
        id: "lead-1",
        assigneeId: "qa-system-agent",
        status: "won",
        leadStage: "won",
      },
      {
        id: "lead-2",
        assigneeId: "qa-system-manager",
        status: "won",
        leadStage: "won",
      },
      {
        id: "lead-3",
        assigneeId: "agent-real-001",
        status: "won",
        leadStage: "won",
      },
      {
        id: "lead-4",
        assigneeId: "qa-system-unknown-lead",
        status: "won",
        leadStage: "won",
      },
    ];

    const result = computeAgentPerformanceMetrics(leads, users);

    expect(result).toHaveLength(1);
    expect(result[0].agentId).toBe("agent-real-001");
    expect(result[0].agentName).toBe("정규 상담원");
    expect(result[0].assignedCount).toBe(1);
    expect(result[0].wonCount).toBe(1);
  });

  it("filters out users having systemAccount === true or .local email", () => {
    const users = [
      {
        id: "sys-acc",
        openId: "custom-sys-id",
        name: "시스템 계정",
        role: "agent",
        systemAccount: true,
      },
      {
        id: "test-email",
        openId: "test-email-id",
        name: "테스트 이메일 계정",
        role: "agent",
        email: "test@domain.local",
      },
      {
        id: "normal",
        openId: "normal-agent-2",
        name: "정규 2",
        role: "agent",
      },
    ];

    const leads = [
      { id: "l1", assigneeId: "custom-sys-id", status: "won" },
      { id: "l2", assigneeId: "test-email-id", status: "won" },
      { id: "l3", assigneeId: "normal-agent-2", status: "won" },
    ];

    const result = computeAgentPerformanceMetrics(leads, users);
    expect(result.map((r) => r.agentId)).toEqual(["normal-agent-2"]);
    expect(result[0].wonCount).toBe(1);
  });
});
