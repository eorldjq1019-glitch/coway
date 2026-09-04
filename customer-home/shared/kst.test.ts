import { describe, it, expect } from "vitest";
import { monthKeyKst, ymdKst, toKstDate } from "./kst.js";

describe("shared/kst: Korea Standard Time (UTC+9) Formatting", () => {
  it("formats KST 1일 00:30 as current month, despite UTC being previous month", () => {
    // 2026-08-31 15:30:00 UTC == 2026-09-01 00:30:00 KST
    const utcDate = new Date("2026-08-31T15:30:00.000Z");

    expect(monthKeyKst(utcDate)).toBe("2026-09");
    expect(ymdKst(utcDate)).toBe("2026-09-01");
  });

  it("correctly identifies standard middle-of-month dates in KST", () => {
    const midMonth = new Date("2026-09-15T12:00:00.000Z"); // 21:00 KST
    expect(monthKeyKst(midMonth)).toBe("2026-09");
    expect(ymdKst(midMonth)).toBe("2026-09-15");
  });

  it("handles string and timestamp inputs safely", () => {
    const ts = new Date("2026-08-31T15:00:00.000Z").getTime(); // 2026-09-01 00:00 KST
    expect(monthKeyKst(ts)).toBe("2026-09");
    expect(ymdKst(ts)).toBe("2026-09-01");

    expect(toKstDate("invalid").getTime()).not.toBeNaN();
  });
});
