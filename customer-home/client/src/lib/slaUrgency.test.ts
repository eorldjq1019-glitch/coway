import { describe, it, expect } from "vitest";
import { isSlaUrgent } from "./slaUrgency";

describe("isSlaUrgent", () => {
  it("null, undefined, empty string, invalid string returns false", () => {
    const now = 1000000000000;
    expect(isSlaUrgent(null, now)).toBe(false);
    expect(isSlaUrgent(undefined, now)).toBe(false);
    expect(isSlaUrgent("", now)).toBe(false);
    expect(isSlaUrgent("invalid-date-string", now)).toBe(false);
  });

  it("30 minutes in the future returns true", () => {
    const now = 1000000000000;
    const in30Min = now + 30 * 60 * 1000;
    expect(isSlaUrgent(in30Min, now)).toBe(true);
  });

  it("2 hours in the future returns false", () => {
    const now = 1000000000000;
    const in2Hours = now + 2 * 360 * 60 * 1000;
    expect(isSlaUrgent(in2Hours, now)).toBe(false);
  });

  it("already passed returns true", () => {
    const now = 1000000000000;
    const passed = now - 10 * 60 * 1000;
    expect(isSlaUrgent(passed, now)).toBe(true);
  });
});
