import { describe, expect, it } from "vitest";
import { contractedAtPatch, isWonStage } from "./contractedAt.js";
import { WON_STAGES } from "./leadOutcome.js";

describe("contractedAtPatch", () => {
  const fixedNow = new Date("2026-10-21T09:00:00.000Z");

  it("7개 계약 단계 각각에 진입 시 contractedAt 기록", () => {
    expect(WON_STAGES).toHaveLength(7);
    for (const stage of WON_STAGES) {
      const patch = contractedAtPatch("consulting", stage, null, fixedNow);
      expect(patch).toEqual({ contractedAt: fixedNow });
    }
  });

  it("이미 contractedAt이 존재하는 경우 새로 쓰지 않음 (기존 시각 보존)", () => {
    const existingDate = new Date("2026-09-01T12:00:00.000Z");
    const patch = contractedAtPatch("consulting", "won", existingDate, fixedNow);
    expect(patch).toEqual({});
  });

  it("계약 -> 취소 -> 다시 계약인 경우에도 existingContractedAt이 있으므로 최초 시각 유지 ({})", () => {
    const originalContractedAt = new Date("2026-08-15T10:00:00.000Z");
    const patch = contractedAtPatch("canceled", "won", originalContractedAt, fixedNow);
    expect(patch).toEqual({});
  });

  it("계약 단계끼리 이동(installed <- contract-sent, won -> contract-sent 등) 시 새로 쓰지 않음", () => {
    expect(contractedAtPatch("contract-sent", "installed", null, fixedNow)).toEqual({});
    expect(contractedAtPatch("won", "contract-sent", null, fixedNow)).toEqual({});
    expect(contractedAtPatch("submitted-to-hq", "hq-review", null, fixedNow)).toEqual({});
  });

  it("비계약 단계로 전이 시 contractedAt 기록하지 않음", () => {
    expect(contractedAtPatch("new", "consulting", null, fixedNow)).toEqual({});
    expect(contractedAtPatch("consulting", "quote_sent", null, fixedNow)).toEqual({});
    expect(contractedAtPatch("consulting", "lost", null, fixedNow)).toEqual({});
    expect(contractedAtPatch("quote_sent", "installation_review", null, fixedNow)).toEqual({});
  });

  it("prevStage가 없는 경우(null / undefined) 계약 단계 진입 시 정상 기록", () => {
    expect(contractedAtPatch(null, "won", null, fixedNow)).toEqual({ contractedAt: fixedNow });
    expect(contractedAtPatch(undefined, "won", undefined, fixedNow)).toEqual({ contractedAt: fixedNow });
    expect(contractedAtPatch(null, "consulting", null, fixedNow)).toEqual({});
  });

  it("now 인자가 생략되면 현재 시간 Date가 들어감", () => {
    const before = new Date();
    const patch = contractedAtPatch("new", "won", null);
    const after = new Date();
    expect(patch.contractedAt).toBeInstanceOf(Date);
    expect((patch.contractedAt as Date).getTime()).toBeGreaterThanOrEqual(before.getTime());
    expect((patch.contractedAt as Date).getTime()).toBeLessThanOrEqual(after.getTime());
  });

  it("isWonStage 도우미 검증", () => {
    for (const stage of WON_STAGES) {
      expect(isWonStage(stage)).toBe(true);
    }
    expect(isWonStage("new")).toBe(false);
    expect(isWonStage("consulting")).toBe(false);
    expect(isWonStage("lost")).toBe(false);
    expect(isWonStage(null)).toBe(false);
    expect(isWonStage(undefined)).toBe(false);
  });
});
