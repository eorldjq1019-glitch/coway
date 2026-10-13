import { describe, it, expect } from "vitest";
import { estimateInitFrom } from "./estimateInit";

describe("estimateInitFrom", () => {
  it("reads quoteSnapshot monthlyFee and term", () => {
    expect(estimateInitFrom({ quoteSnapshot: { monthlyFee: 45900, term: 60 } })).toEqual({ monthly: 45900, term: 60 });
  });
  it("ignores unsupported term", () => {
    expect(estimateInitFrom({ quoteSnapshot: { monthlyFee: 45900, term: 48 } }).term).toBeUndefined();
  });
  it("falls back to planJson.monthlyTotal", () => {
    expect(estimateInitFrom({ planJson: { monthlyTotal: 32000 } }).monthly).toBe(32000);
  });
  it("returns undefined when nothing is stored", () => {
    expect(estimateInitFrom({})).toEqual({ monthly: undefined, term: undefined });
  });
  it("treats zero string as undefined", () => {
    expect(estimateInitFrom({ quoteSnapshot: { monthlyFee: "0" } }).monthly).toBeUndefined();
  });
});
