import { describe, it, expect, vi, beforeEach } from "vitest";

const mockLogs: any[] = [];
const mockUsers: any[] = [];

vi.mock("./db/auditLogs.js", () => ({
  listAuditLogsSince: vi.fn(async () => mockLogs),
}));

vi.mock("./db/admin.js", () => ({
  listAuditLogs: vi.fn(async () => []),
  listUsers: vi.fn(async () => mockUsers),
}));

vi.mock("./db.js", () => ({
  createAuditLog: vi.fn(async () => ({ id: "audit-mock" })),
}));

import { auditLogsRouter } from "./routers/auditLogsRouter.js";

function createCaller(role: string, openId = "dev-user") {
  return auditLogsRouter.createCaller({
    user: { openId, role, name: "개발자", email: "dev@coway.test" } as any,
    claims: { role },
    role,
  } as any);
}

describe("QF3: securityAlerts who & actor name enrichment", () => {
  beforeEach(() => {
    mockLogs.length = 0;
    mockUsers.length = 0;
  });

  it("직원 있는 actorId는 이름·직급 라벨을 반환하고, 없는 actorId는 null과 가린 이메일을 유지한다", async () => {
    mockUsers.push(
      { openId: "emp-101", name: "김상담", role: "agent", email: "agent.kim@coway.test" },
      { openId: "emp-102", name: "박팀장", role: "manager", email: "manager.park@coway.test" },
    );

    mockLogs.push(
      {
        actorId: "emp-101",
        actorEmail: "agent.kim@coway.test",
        action: "consultation.unmask_phone",
        createdAt: new Date("2026-10-20T10:00:00+09:00"),
      },
      {
        actorId: "emp-101",
        actorEmail: "agent.kim@coway.test",
        action: "consultation.unmask_phone",
        createdAt: new Date("2026-10-20T11:00:00+09:00"),
      },
      {
        actorId: "unknown-999",
        actorEmail: "outsider@external.test",
        action: "consultation.unmask_phone",
        createdAt: new Date("2026-10-20T12:00:00+09:00"),
      },
    );

    const caller = createCaller("super_admin");
    const result = await caller.securityAlerts();

    expect(result.unmaskTop).toHaveLength(2);

    // 1) 직원 있는 actorId
    const empItem = result.unmaskTop.find((item) => item.actorId === "emp-101");
    expect(empItem).toBeDefined();
    expect(empItem?.actorName).toBe("김상담");
    expect(empItem?.actorRoleLabel).toBe("상담원");
    expect(empItem?.who).toBe("ag***@coway.test");
    expect(empItem?.count).toBe(2);

    // 2) 직원 목록에 없는 actorId
    const unknownItem = result.unmaskTop.find((item) => item.actorId === "unknown-999");
    expect(unknownItem).toBeDefined();
    expect(unknownItem?.actorName).toBeNull();
    expect(unknownItem?.actorRoleLabel).toBeNull();
    expect(unknownItem?.who).toBe("ou***@external.test");
    expect(unknownItem?.count).toBe(1);
  });

  it("반환 객체 전체에 이메일 원문이 노출되지 않는다", async () => {
    mockUsers.push({
      openId: "emp-secret",
      name: "비밀원",
      role: "agent",
      email: "secret.person@coway.test",
    });

    mockLogs.push({
      actorId: "emp-secret",
      actorEmail: "secret.person@coway.test",
      action: "consultation.unmask_phone",
      createdAt: new Date("2026-10-20T10:00:00+09:00"),
    });

    const caller = createCaller("super_admin");
    const result = await caller.securityAlerts();
    const serialized = JSON.stringify(result);

    expect(serialized).not.toContain("secret.person@coway.test");
    expect(serialized).toContain("se***@coway.test");
  });

  it("심야 접근(lateNight) 집계에도 직원 이름과 직급이 정상 반영된다", async () => {
    mockUsers.push({
      openId: "night-agent",
      name: "야간원",
      role: "agent",
      email: "night.worker@coway.test",
    });

    // 02:00 KST = 17:00 UTC
    mockLogs.push({
      actorId: "night-agent",
      actorEmail: "night.worker@coway.test",
      action: "consultation.unmask_phone",
      createdAt: new Date("2026-10-19T17:30:00Z"),
    });

    const caller = createCaller("super_admin");
    const result = await caller.securityAlerts();

    expect(result.lateNight).toHaveLength(1);
    expect(result.lateNight[0].actorId).toBe("night-agent");
    expect(result.lateNight[0].actorName).toBe("야간원");
    expect(result.lateNight[0].actorRoleLabel).toBe("상담원");
    expect(result.lateNight[0].who).toBe("ni***@coway.test");
  });

  it("developerProcedure 권한 미충족 시(agent 등) FORBIDDEN 에러를 던진다", async () => {
    const caller = createCaller("agent");
    await expect(caller.securityAlerts()).rejects.toThrow(/FORBIDDEN|권한/);
  });
});
