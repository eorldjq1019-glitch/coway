import { describe, it, expect } from "vitest";
import { assertNoWriteScenarios, buildFactsLive } from "./live.mjs";
import { QA_ROLE_ACCOUNTS, QA_ROLES } from "./live-auth.mjs";
import { getExecutionPlan, getRoutesForRole, ALL_ADMIN_ROUTES } from "./live-routes.mjs";

describe("live.mjs & admin live modules", () => {
  it("쓰기 시나리오 차단 검사", () => {
    expect(() => assertNoWriteScenarios(["node", "live.mjs", "write-safe"])).toThrow("write-safe");
    expect(() => assertNoWriteScenarios(["node", "live.mjs", "destructive"])).toThrow("destructive");
    expect(() => assertNoWriteScenarios(["node", "live.mjs", "external"])).toThrow("external");
    expect(() => assertNoWriteScenarios(["node", "live.mjs", "--selftest"])).not.toThrow();
  });

  it("5대 QA 계정 및 역할 무결성", () => {
    expect(QA_ROLES).toEqual(["agent", "manager", "branch_manager", "developer", "president"]);
    for (const r of QA_ROLES) {
      expect(QA_ROLE_ACCOUNTS[r]).toBeDefined();
      expect(QA_ROLE_ACCOUNTS[r].name).toContain("QA 점검");
    }
    expect(QA_ROLE_ACCOUNTS.agent.role).toBe("agent");
    expect(QA_ROLE_ACCOUNTS.manager.role).toBe("manager");
    expect(QA_ROLE_ACCOUNTS.branch_manager.role).toBe("branch_manager");
    expect(QA_ROLE_ACCOUNTS.developer.role).toBe("super_admin");
    expect(QA_ROLE_ACCOUNTS.president.role).toBe("president");
  });

  it("실행 계획: 대표 2테마, 개발자 developer경로만, 5역할", () => {
    const plan = getExecutionPlan();
    expect(plan).toHaveLength(5);

    const pres = plan.find((p) => p.role === "president");
    expect(pres).toBeDefined();
    expect(pres.themes).toEqual(["light", "dark"]);
    expect(pres.routes.length).toBeGreaterThanOrEqual(20);

    const dev = plan.find((p) => p.role === "developer");
    expect(dev).toBeDefined();
    expect(dev.themes).toEqual(["light"]);
    expect(dev.routes.every((r) => r.startsWith("/developer/"))).toBe(true);

    const agent = plan.find((p) => p.role === "agent");
    expect(agent).toBeDefined();
    expect(agent.themes).toEqual(["light"]);
    expect(agent.routes).toContain("/inbox");
    expect(agent.routes).toContain("/customers");
    expect(agent.routes).not.toContain("/system");
  });

  it("facts-live.json 데이터 구조 빌드 검증", () => {
    const facts = buildFactsLive({
      commit: "abcdef123456",
      base: "http://localhost:3002",
      startedAt: new Date().toISOString(),
      roles: ["agent", "manager", "branch_manager", "developer", "president"],
      violations: [],
      screenshots: ["shot1.png"],
      changedRoutes: ["/inbox"],
    });

    expect(facts.lane.mode).toBe("live-readonly");
    expect(facts.lane.firebaseProject).toBe("coway-2026");
    expect(facts.lane.commit).toBe("abcdef123456");
    expect(facts.lane.roles).toHaveLength(5);
    expect(facts.violations).toHaveLength(0);
    expect(facts.screenshots).toEqual(["shot1.png"]);
  });
});
