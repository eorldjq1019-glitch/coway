import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { describe, it, expect } from "vitest";
import { assertNoWriteScenarios, buildFactsLive, loadCheckScriptSrc, collectVisitDataWithRetry } from "./live.mjs";
import { QA_ROLE_ACCOUNTS, QA_ROLES } from "./live-auth.mjs";
import { getExecutionPlan, getRoutesForRole, ALL_ADMIN_ROUTES } from "./live-routes.mjs";
import { evaluateVisitViolations, QA_ROLE_LABELS, collectVisitDataInBrowser } from "./live-visit.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function evalInMockBrowser(injectionStr, { bodyText = "" } = {}) {
  const fakeDoc = {
    body: { innerText: bodyText },
    documentElement: { classList: { contains: () => false } },
    querySelectorAll: () => [],
  };
  const fakeWin = {
    getComputedStyle: () => ({
      display: "block",
      visibility: "visible",
      opacity: "1",
      backgroundColor: "rgb(255, 255, 255)",
      color: "rgb(0, 0, 0)",
      fontSize: "14px",
      fontWeight: "400",
    }),
  };
  const sandbox = {
    document: fakeDoc,
    window: fakeWin,
    Set,
    RegExp,
    Math,
    parseFloat,
    parseInt,
    Number,
    Boolean,
    String,
  };
  vm.createContext(sandbox);
  return vm.runInContext(injectionStr, sandbox);
}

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
    const mockVisits = [
      { role: "agent", theme: "light", route: "/inbox", ready: true, shell: true, loginScreen: false, roleLabel: "상담원", darkApplied: false },
    ];
    const facts = buildFactsLive({
      commit: "abcdef123456",
      base: "http://localhost:3002",
      startedAt: new Date().toISOString(),
      roles: ["agent", "manager", "branch_manager", "developer", "president"],
      violations: [],
      screenshots: ["shot1.png"],
      changedRoutes: ["/inbox"],
      visits: mockVisits,
      plannedVisits: 1,
    });

    expect(facts.lane.mode).toBe("live-readonly");
    expect(facts.lane.firebaseProject).toBe("coway-2026");
    expect(facts.lane.commit).toBe("abcdef123456");
    expect(facts.lane.roles).toHaveLength(5);
    expect(facts.violations).toHaveLength(0);
    expect(facts.screenshots).toEqual(["shot1.png"]);
    expect(facts.plannedVisits).toBe(1);
    expect(facts.visits).toEqual(mockVisits);
  });
});

describe("live-visit.mjs 방문 증거 및 위반 감지 검증", () => {
  it("정상 관리자 방문 (shell: true, roleLabel 일치) → 위반 0건", () => {
    const violations = evaluateVisitViolations({
      role: "agent", theme: "light", route: "/inbox", ready: true,
      shell: true, loginScreen: false, roleLabel: "상담원", darkApplied: false,
    });
    expect(violations).toHaveLength(0);
  });

  it("loginScreen 감지 또는 shell 미존재 → auth_failed", () => {
    const v1 = evaluateVisitViolations({
      role: "agent", theme: "light", route: "/inbox", ready: true,
      shell: false, loginScreen: true, roleLabel: "", darkApplied: false,
    });
    expect(v1.some((v) => v.kind === "auth_failed")).toBe(true);
  });

  it("역할 라벨 불일치 → auth_failed", () => {
    const v = evaluateVisitViolations({
      role: "developer", theme: "light", route: "/developer/home", ready: true,
      shell: true, loginScreen: false, roleLabel: "상담원", darkApplied: false,
    });
    expect(v.some((v) => v.kind === "auth_failed" && v.detail.includes("역할 라벨 불일치"))).toBe(true);
  });

  it("다크 모드 미적용 (theme: dark, darkApplied: false) → theme_not_applied", () => {
    const v = evaluateVisitViolations({
      role: "president", theme: "dark", route: "/system", ready: true,
      shell: true, loginScreen: false, roleLabel: "사장님", darkApplied: false,
    });
    expect(v.some((v) => v.kind === "theme_not_applied")).toBe(true);
  });

  it("다크 모드 정상 적용 → 위반 0건", () => {
    const v = evaluateVisitViolations({
      role: "president", theme: "dark", route: "/system", ready: true,
      shell: true, loginScreen: false, roleLabel: "사장님", darkApplied: true,
    });
    expect(v).toHaveLength(0);
  });
});

describe("실제 브라우저 주입 검사 스크립트 컴파일 및 실행 검증 (QAH1F)", () => {
  it("live.mjs 주입 문자열 문법 오류 없이 컴파일 (new Function)", () => {
    const src = loadCheckScriptSrc();
    const injection = `(${src})()`;
    expect(() => new Function("return " + injection)).not.toThrow();
  });

  it("깨끗한 본문에서 위반 0건 반환 (node:vm 실행)", () => {
    const src = loadCheckScriptSrc();
    const injection = `(${src})()`;
    const res = evalInMockBrowser(injection, { bodyText: "정상 관리자 대시보드 화면" });
    expect(Array.isArray(res)).toBe(true);
    expect(res).toHaveLength(0);
  });

  it("enc:v1: 포함 본문에서 encryption_exposed 위반 1건 반환", () => {
    const src = loadCheckScriptSrc();
    const injection = `(${src})()`;
    const res = evalInMockBrowser(injection, { bodyText: "식별자 enc:v1:abcdef123456" });
    expect(Array.isArray(res)).toBe(true);
    expect(res).toHaveLength(1);
    expect(res[0].kind).toBe("encryption_exposed");
  });

  it("contrast-audit.browser.js 도 같은 주입 방식으로 컴파일 가능 (new Function)", () => {
    const contrastSrc = fs.readFileSync(path.join(__dirname, "contrast-audit.browser.js"), "utf8");
    const injection = `(${contrastSrc})("test")`;
    expect(() => new Function("return " + injection)).not.toThrow();
  });
});

describe("collectVisitDataWithRetry 역할 라벨 대기 검증 (SHL1)", () => {
  it("첫 읽기 '확인 중' → 두 번째 '사장님' 이면 최종 '사장님' 반환", async () => {
    let callCount = 0;
    const mockPage = {
      evaluate: async () => {
        callCount++;
        return {
          shell: true,
          loginScreen: false,
          roleLabel: callCount === 1 ? "확인 중" : "사장님",
          darkApplied: false,
        };
      },
      waitForTimeout: async () => {},
    };
    const res = await collectVisitDataWithRetry(mockPage, 10000, 500);
    expect(res.roleLabel).toBe("사장님");
    expect(callCount).toBe(2);
  });

  it("10초 내내 확인 중이면 '확인 중' 반환", async () => {
    let callCount = 0;
    const mockPage = {
      evaluate: async () => {
        callCount++;
        return {
          shell: true,
          loginScreen: false,
          roleLabel: "확인 중",
          darkApplied: false,
        };
      },
      waitForTimeout: async () => {},
    };
    const res = await collectVisitDataWithRetry(mockPage, 10000, 500);
    expect(res.roleLabel).toBe("확인 중");
    expect(callCount).toBe(21);
  });
});
