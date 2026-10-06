import { describe, it, expect } from "vitest";
import { planShareTokenStrip, type EventProps } from "./shareTokenStripPlan.js";

describe("planShareTokenStrip", () => {
  it("case 1: strips shareToken, sets viaShare=true, preserves original", () => {
    const original: EventProps = { shareToken: "abc", page: "x" };
    const result = planShareTokenStrip(original);

    expect(result.change).toBe(true);
    if (result.change) {
      expect(result.next).toEqual({ page: "x", viaShare: true });
      expect("shareToken" in result.next).toBe(false);
    }
    expect(original).toEqual({ shareToken: "abc", page: "x" });
  });

  it("case 2: handles empty string shareToken as key present", () => {
    const original: EventProps = { shareToken: "" };
    const result = planShareTokenStrip(original);

    expect(result.change).toBe(true);
    if (result.change) {
      expect(result.next).toEqual({ viaShare: true });
      expect("shareToken" in result.next).toBe(false);
    }
  });

  it("case 3: no change when only viaShare=true is present", () => {
    const original: EventProps = { viaShare: true };
    const result = planShareTokenStrip(original);
    expect(result.change).toBe(false);
  });

  it("case 4: no change when shareToken key is absent", () => {
    const original: EventProps = { page: "x" };
    const result = planShareTokenStrip(original);
    expect(result.change).toBe(false);
  });

  it("case 5: no change on null, undefined, array, or string", () => {
    expect(planShareTokenStrip(null).change).toBe(false);
    expect(planShareTokenStrip(undefined).change).toBe(false);
    expect(planShareTokenStrip([] as unknown as EventProps).change).toBe(false);
    expect(planShareTokenStrip("str" as unknown as EventProps).change).toBe(false);
  });

  it("case 6: overrides existing viaShare=false to true", () => {
    const original: EventProps = { shareToken: "t", viaShare: false };
    const result = planShareTokenStrip(original);

    expect(result.change).toBe(true);
    if (result.change) {
      expect(result.next.viaShare).toBe(true);
      expect("shareToken" in result.next).toBe(false);
    }
  });

  it("handles null or undefined shareToken value as key present", () => {
    const original: EventProps = { shareToken: null, category: "water" };
    const result = planShareTokenStrip(original);

    expect(result.change).toBe(true);
    if (result.change) {
      expect(result.next).toEqual({ category: "water", viaShare: true });
      expect("shareToken" in result.next).toBe(false);
    }
  });
});
