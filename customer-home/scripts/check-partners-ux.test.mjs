import { describe, it, expect } from "vitest";
import { judgePartnersUx, EXPECTED_KEYS } from "./check-partners-ux.mjs";
import { currentHead } from "./qa-commit.mjs";

function buildValidFacts(overrides = {}) {
  return {
    lane: {
      startedAt: new Date().toISOString(),
      commit: currentHead(),
      mode: "emulator",
    },
    uxPartners: {
      total: 32,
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

describe("check-partners-ux gate logic", () => {
  it("정상 통과 (32개 키·전부 0)", () => {
    const facts = buildValidFacts();
    const res = judgePartnersUx(facts);
    expect(res.pass).toBe(true);
    expect(res.errors).toHaveLength(0);
  });

  it("없음 실패 (uxPartners 없음)", () => {
    const facts = {
      lane: { startedAt: new Date().toISOString() },
    };
    const res = judgePartnersUx(facts);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("uxPartners") && e.includes("결과 없음"))).toBe(true);
  });

  it("키 1개 누락 (측정 누락 1건)", () => {
    const missingKeys = EXPECTED_KEYS.slice(1);
    const facts = buildValidFacts({
      total: 31,
      measuredKeys: missingKeys,
    });
    const res = judgePartnersUx(facts);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("측정 누락 1건"))).toBe(true);
  });

  it("대비 1 실패 (contrast 1)", () => {
    const facts = buildValidFacts({
      contrast: 1,
    });
    const res = judgePartnersUx(facts);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("대비 1"))).toBe(true);
  });

  it("커밋 불일치 facts → FAIL", () => {
    const facts = buildValidFacts();
    facts.lane.commit = "stale-commit-0000000";
    const res = judgePartnersUx(facts);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("점검 결과가 지금 코드로 돌린 것이 아닙니다"))).toBe(true);
  });
});
