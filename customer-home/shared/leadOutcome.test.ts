import { describe, it, expect } from "vitest";
import {
  WON_STAGES,
  isWonStage,
  stageOf,
  isWon,
  toDate,
  calculateMedian,
  getProductName,
} from "./leadOutcome.js";

describe("shared/leadOutcome DEF1 단일 계약 판정 규격", () => {
  it("1. 7대 계약 완료 및 후속 단계 모두 isWonStage true 판정 (사장님 10-21 기준)", () => {
    const expectedStages = [
      "won",
      "contract_ready",
      "submitted-to-hq",
      "hq-review",
      "contract-sent",
      "install-scheduled",
      "installed",
    ];

    expect(WON_STAGES).toEqual(expectedStages);

    for (const stage of expectedStages) {
      expect(isWonStage(stage)).toBe(true);
      expect(isWon({ leadStage: stage })).toBe(true);
      expect(isWon({ status: stage })).toBe(true);
    }
  });

  it("2. 비계약 단계(new, consulting, quote_sent, lost, on_hold 등)는 false 판정", () => {
    const nonWonStages = [
      "new",
      "consulting",
      "quote_sent",
      "lost",
      "on_hold",
      "contact_attempt",
      "cancelled",
      "deleted",
      "",
      null,
      undefined,
    ];

    for (const stage of nonWonStages) {
      expect(isWonStage(stage)).toBe(false);
      expect(isWon({ leadStage: stage })).toBe(false);
      expect(isWon({ status: stage })).toBe(false);
    }

    expect(isWon(null)).toBe(false);
    expect(isWon(undefined)).toBe(false);
    expect(isWon({})).toBe(false);
  });

  it("3. stageOf는 leadStage 우선, 없으면 status 반환", () => {
    expect(stageOf({ leadStage: "contract-sent", status: "consulting" })).toBe("contract-sent");
    expect(stageOf({ status: "install-scheduled" })).toBe("install-scheduled");
    expect(stageOf({})).toBeNull();
    expect(stageOf(null)).toBeNull();
  });

  it("4. toDate, calculateMedian, getProductName 유틸 동작 검증", () => {
    const d = new Date("2026-10-21T00:00:00Z");
    expect(toDate(d)).toEqual(d);
    expect(toDate({ toDate: () => d })).toEqual(d);
    expect(toDate("invalid")).toBeNull();
    expect(toDate(null)).toBeNull();

    expect(calculateMedian([])).toBeNull();
    expect(calculateMedian([10])).toBe(10);
    expect(calculateMedian([10, 20, 30])).toBe(20);
    expect(calculateMedian([10, 20, 30, 40])).toBe(25);

    expect(getProductName("p1", null)).toBe("삭제된 제품");
    expect(getProductName("p1", new Map([["p1", "아이콘 정수기"]]))).toBe("아이콘 정수기");
    expect(getProductName("p2", [{ id: "p2", name: "비데" }])).toBe("비데");
    expect(getProductName("p3", { p3: "공기청정기" })).toBe("공기청정기");
  });
});
