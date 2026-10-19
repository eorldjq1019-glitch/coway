import { describe, it, expect } from "vitest";
import { judgeAdminLive, createValidMockFactsLive } from "./check-admin-live.mjs";

describe("check-admin-live gate logic", () => {
  it("정상 통과 (5역할 완비, 위반 0건)", () => {
    const facts = createValidMockFactsLive();
    const res = judgeAdminLive(facts);
    expect(res.pass).toBe(true);
    expect(res.errors).toHaveLength(0);
  });

  it("facts 부재/무효 → FAIL", () => {
    const res = judgeAdminLive(null);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("데이터 무효"))).toBe(true);
  });

  it("isFactsCurrent false (커밋 불일치) → FAIL", () => {
    const facts = createValidMockFactsLive();
    facts.lane.commit = "stale-commit-0000000";
    const res = judgeAdminLive(facts);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("점검 결과가 지금 코드로 돌린 것이 아닙니다"))).toBe(true);
  });

  it("mode ≠ live-readonly → FAIL", () => {
    const facts = createValidMockFactsLive();
    facts.lane.mode = "emulator";
    const res = judgeAdminLive(facts);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("lane.mode 불일치"))).toBe(true);
  });

  it("firebaseProject ≠ coway-2026 → FAIL", () => {
    const facts = createValidMockFactsLive();
    facts.lane.firebaseProject = "coway-staging";
    const res = judgeAdminLive(facts);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("firebaseProject 불일치"))).toBe(true);
  });

  it("roles 5역할 중 하나라도 누락 → FAIL", () => {
    const facts = createValidMockFactsLive();
    facts.lane.roles = ["agent", "manager", "branch_manager", "president"]; // developer 누락
    const res = judgeAdminLive(facts);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("점검 역할 누락") && e.includes("developer"))).toBe(true);
  });

  it("violations > 0 → FAIL (처음 10개 출력)", () => {
    const facts = createValidMockFactsLive();
    facts.violations = [
      { role: "agent", theme: "light", route: "/inbox", kind: "internal_code_exposed", detail: "코드 promo 노출" },
      { role: "president", theme: "dark", route: "/system", kind: "dialog_transparent", detail: "알파 < 1" },
    ];
    const res = judgeAdminLive(facts);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("화면 점검 위반 2건 발생"))).toBe(true);
    expect(res.errors.some((e) => e.includes("internal_code_exposed"))).toBe(true);
  });

  it("visits 없음 → FAIL", () => {
    const facts = createValidMockFactsLive();
    delete facts.visits;
    const res = judgeAdminLive(facts);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("방문 기록(visits)이 없습니다"))).toBe(true);
  });

  it("방문 수 부족 (visits.length < plannedVisits) → FAIL", () => {
    const facts = createValidMockFactsLive();
    facts.visits = facts.visits.slice(0, 10);
    const res = judgeAdminLive(facts);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("부족합니다"))).toBe(true);
  });

  it("계획 방문 수 비정상 작음 (plannedVisits < 20) → FAIL", () => {
    const facts = createValidMockFactsLive();
    facts.plannedVisits = 15;
    facts.visits = facts.visits.slice(0, 15);
    const res = judgeAdminLive(facts);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("비정상적으로 작습니다"))).toBe(true);
  });

  it("한 역할이 전부 loginScreen FAIL(auth_failed)", () => {
    const facts = createValidMockFactsLive();
    for (const v of facts.visits) {
      if (v.role === "agent") {
        v.shell = false;
        v.loginScreen = true;
        v.roleLabel = "";
      }
    }
    facts.violations.push({
      role: "agent",
      theme: "light",
      route: "/inbox",
      kind: "auth_failed",
      detail: "로그인 화면 문구 감지, .admin-shell 미존재",
    });
    const res = judgeAdminLive(facts);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("auth_failed"))).toBe(true);
    expect(res.errors.some((e) => e.includes("진입 증거 부족 역할") && e.includes("agent"))).toBe(true);
  });

  it("dark 미적용 FAIL (theme_not_applied)", () => {
    const facts = createValidMockFactsLive();
    facts.violations.push({
      role: "president",
      theme: "dark",
      route: "/system",
      kind: "theme_not_applied",
      detail: "다크 테마 미적용 (html.admin-dark 부재)",
    });
    const res = judgeAdminLive(facts);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("theme_not_applied"))).toBe(true);
  });
});
