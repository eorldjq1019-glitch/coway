import { describe, it, expect } from "vitest";
import { judgePublicUx, EXPECTED_KEYS } from "./check-public-ux.mjs";
import { currentHead } from "./qa-commit.mjs";

function buildValidFacts(overrides = {}) {
  return {
    lane: {
      startedAt: new Date().toISOString(),
      commit: currentHead(),
      mode: "emulator",
    },
    uxPublic: {
      total: 24,
      contrast: 0,
      clip: 0,
      overlap: 0,
      consoleErrors: 0,
      timeOnly: 0,
      english: 0,
      navFail: 0,
      measuredKeys: [...EXPECTED_KEYS],
      items: [],
      ...overrides,
    },
  };
}

describe("check-public-ux gate logic", () => {
  it("정상(24키·전부 0) 통과", () => {
    const facts = buildValidFacts();
    const res = judgePublicUx(facts);
    expect(res.pass).toBe(true);
    expect(res.errors).toHaveLength(0);
  });

  it("uxPublic 없음 실패", () => {
    const facts = {
      lane: { startedAt: new Date().toISOString() },
    };
    const res = judgePublicUx(facts);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("uxPublic") && e.includes("결과 없음"))).toBe(true);
  });

  it("uxPublic 실행 오류 시 실패", () => {
    const facts = {
      lane: { startedAt: new Date().toISOString() },
      uxPublic: { error: "브라우저 기동 실패" },
    };
    const res = judgePublicUx(facts);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("실행 오류") && e.includes("브라우저 기동 실패"))).toBe(true);
  });

  it("키 1개 누락 → 측정 누락 1건", () => {
    const missingKeys = EXPECTED_KEYS.slice(1);
    const facts = buildValidFacts({
      total: 23,
      measuredKeys: missingKeys,
    });
    const res = judgePublicUx(facts);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("측정 누락 1건"))).toBe(true);
  });

  it("contrast 2 → 실패 문구에 대비", () => {
    const facts = buildValidFacts({
      contrast: 2,
    });
    const res = judgePublicUx(facts);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("대비 2"))).toBe(true);
  });

  it("기타 위반 항목(잘림, 겹침, 콘솔, 이동실패 등) 발생 시 실패", () => {
    const facts = buildValidFacts({
      clip: 1,
      overlap: 1,
      consoleErrors: 1,
      timeOnly: 1,
      english: 1,
      navFail: 1,
    });
    const res = judgePublicUx(facts);
    expect(res.pass).toBe(false);
    const errStr = res.errors.join(" ");
    expect(errStr).toContain("잘림 1");
    expect(errStr).toContain("겹침 1");
    expect(errStr).toContain("콘솔오류 1");
    expect(errStr).toContain("날짜없는시각 1");
    expect(errStr).toContain("영어문구 1");
    expect(errStr).toContain("이동실패 1");
  });

  it("커밋 불일치 facts → FAIL", () => {
    const facts = buildValidFacts();
    facts.lane.commit = "stale-commit-0000000";
    const res = judgePublicUx(facts);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("점검 결과가 지금 코드로 돌린 것이 아닙니다"))).toBe(true);
  });
});
