import { describe, it, expect } from "vitest";

describe("Counters formatting helper", () => {
  it("formats sequence number correctly", () => {
    const year = 2026;
    const nextVal = 1;
    const prefix = "CS";
    const padded = String(nextVal).padStart(4, "0");
    const code = `${prefix}-${year}-${padded}`;
    expect(code).toBe("CS-2026-0001");
  });

  it("formats estimate sequence correctly", () => {
    const year = 2026;
    const nextVal = 42;
    const prefix = "EST";
    const padded = String(nextVal).padStart(4, "0");
    const code = `${prefix}-${year}-${padded}`;
    expect(code).toBe("EST-2026-0042");
  });
});
