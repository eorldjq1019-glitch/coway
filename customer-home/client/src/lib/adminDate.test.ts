import { describe, it, expect } from "vitest";
import { kstDayRangeIso, fmtKst } from "./adminDate";

describe("kstDayRangeIso", () => {
  it("2026-09-18 의 from 은 2026-09-17T15:00:00.000Z", () => {
    const { from } = kstDayRangeIso("2026-09-18");
    expect(from).toBe("2026-09-17T15:00:00.000Z");
  });

  it("2026-09-18 의 to 는 2026-09-18T14:59:59.999Z", () => {
    const { to } = kstDayRangeIso(undefined, "2026-09-18");
    expect(to).toBe("2026-09-18T14:59:59.999Z");
  });

  it("2026-09-18 하루 범위 (from, to 동시 지정)", () => {
    const { from, to } = kstDayRangeIso("2026-09-18", "2026-09-18");
    expect(from).toBe("2026-09-17T15:00:00.000Z");
    expect(to).toBe("2026-09-18T14:59:59.999Z");
  });

  it("from, to 둘 다 없으면 빈 객체", () => {
    expect(kstDayRangeIso()).toEqual({});
  });
});

describe("fmtKst", () => {
  it("null 이면 '-'", () => {
    expect(fmtKst(null)).toBe("-");
  });

  it("undefined 이면 '-'", () => {
    expect(fmtKst(undefined)).toBe("-");
  });

  it("Invalid Date 이면 '-'", () => {
    expect(fmtKst("not-a-date")).toBe("-");
  });

  it("UTC 자정 → KST 09:00 포함", () => {
    const result = fmtKst("2026-09-18T00:00:00Z");
    expect(result).toContain("09:00");
  });
});
