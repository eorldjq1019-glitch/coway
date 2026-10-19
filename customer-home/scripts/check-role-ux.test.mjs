import { describe, it, expect } from "vitest";
import { judgeRoleUx, EXPECTED_KEYS } from "./check-role-ux.mjs";
import { currentHead } from "./qa-commit.mjs";

function buildValidFacts(overrides = {}) {
  return {
    lane: {
      startedAt: new Date().toISOString(),
      commit: currentHead(),
      mode: "emulator",
    },
    uxRoles: {
      total: EXPECTED_KEYS.length,
      contrast: 0,
      clip: 0,
      consoleErrors: 0,
      timeOnly: 0,
      english: 0,
      navFail: 0,
      sessionLost: 0,
      measuredKeys: [...EXPECTED_KEYS],
      items: [],
      ...overrides,
    },
  };
}

describe("check-role-ux gate logic", () => {
  it("정상(기대키 전부·전부 0) 통과", () => {
    const facts = buildValidFacts();
    const res = judgeRoleUx(facts);
    expect(res.pass).toBe(true);
    expect(res.errors).toHaveLength(0);
  });

  it("uxRoles 없음 실패", () => {
    const facts = {
      lane: { startedAt: new Date().toISOString() },
    };
    const res = judgeRoleUx(facts);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("uxRoles") && e.includes("결과 없음"))).toBe(true);
  });

  it("uxRoles 실행 오류 시 실패", () => {
    const facts = {
      lane: { startedAt: new Date().toISOString() },
      uxRoles: { error: "역할 전환 중 DB 오류" },
    };
    const res = judgeRoleUx(facts);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("실행 오류") && e.includes("역할 전환 중 DB 오류"))).toBe(true);
  });

  it("키 1개 누락 → 측정 누락 1건", () => {
    const missingKeys = EXPECTED_KEYS.slice(1);
    const facts = buildValidFacts({
      total: EXPECTED_KEYS.length - 1,
      measuredKeys: missingKeys,
    });
    const res = judgeRoleUx(facts);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("측정 누락 1건"))).toBe(true);
  });

  it("navFail 1 실패", () => {
    const facts = buildValidFacts({
      navFail: 1,
      items: [{ key: EXPECTED_KEYS[0], error: "거부 화면 없음" }],
    });
    const res = judgeRoleUx(facts);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("이동실패 1"))).toBe(true);
  });

  it("커밋 불일치 facts → FAIL", () => {
    const facts = buildValidFacts();
    facts.lane.commit = "stale-commit-0000000";
    const res = judgeRoleUx(facts);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("점검 결과가 지금 코드로 돌린 것이 아닙니다"))).toBe(true);
  });

  it("sessionLost 0 이고 나머지 0 → PASS", () => {
    const facts = buildValidFacts({ sessionLost: 0 });
    const res = judgeRoleUx(facts);
    expect(res.pass).toBe(true);
    expect(res.errors).toHaveLength(0);
  });

  it("sessionLost 1 → FAIL", () => {
    const facts = buildValidFacts({ sessionLost: 1 });
    const res = judgeRoleUx(facts);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("세션 끊김 1곳 — 측정 안 됨"))).toBe(true);
  });
});
