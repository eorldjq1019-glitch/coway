import { describe, it, expect } from "vitest";
import { computeEstimateReceipt } from "./estimateReceiptCalc";

describe("computeEstimateReceipt", () => {
  it("calculates net monthly fee and daily cost with standard card discount", () => {
    const result = computeEstimateReceipt(45000, 15000);
    expect(result.netMonthly).toBe(30000);
    expect(result.dailyCost).toBe(1000);
  });

  it("clamps net monthly fee to 0 if totalMonthlyFee is less than card discount", () => {
    const result = computeEstimateReceipt(10000, 15000);
    expect(result.netMonthly).toBe(0);
    expect(result.dailyCost).toBe(0);
  });

  it("uses default card discount of 15000 if omitted", () => {
    const result = computeEstimateReceipt(35000);
    expect(result.netMonthly).toBe(20000);
    expect(result.dailyCost).toBe(666);
  });
});
