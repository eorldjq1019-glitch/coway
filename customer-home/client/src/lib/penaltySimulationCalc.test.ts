import { describe, it, expect } from "vitest";
import { computePenalty } from "./penaltySimulationCalc";

describe("computePenalty", () => {
  it("calculates remaining months and penalty correctly for active term", () => {
    const result = computePenalty(30000, 36, 12);
    expect(result.remainingMonths).toBe(24);
    // 24 * 30000 * 0.1 = 72000
    expect(result.estimatedPenalty).toBe(72000);
    expect(result.isMatured).toBe(false);
  });

  it("returns penalty 0 when usedMonths >= termMonths", () => {
    const result = computePenalty(30000, 36, 36);
    expect(result.remainingMonths).toBe(0);
    expect(result.estimatedPenalty).toBe(0);
    expect(result.isMatured).toBe(true);
  });

  it("handles usedMonths exceeding termMonths gracefully", () => {
    const result = computePenalty(30000, 36, 40);
    expect(result.remainingMonths).toBe(0);
    expect(result.estimatedPenalty).toBe(0);
    expect(result.isMatured).toBe(true);
  });
});
