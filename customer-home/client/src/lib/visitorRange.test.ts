import { describe, it, expect } from "vitest";
import { visitorRange } from "./visitorRange";

describe("visitorRange", () => {
  it("같은 분 안의 두 시각은 같은 from/to", () => {
    const base = Date.UTC(2026, 9, 13, 2, 30, 0);
    expect(visitorRange(7, base)).toEqual(visitorRange(7, base + 59000));
  });
  it("days 7 → to-from = 7일", () => {
    const r = visitorRange(7, Date.UTC(2026, 9, 13, 2, 30, 12));
    expect(r.to - r.from).toBe(7 * 86400000);
    expect(r.to % 60000).toBe(0);
  });
});
