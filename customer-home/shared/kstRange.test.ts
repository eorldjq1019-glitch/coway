import { describe, it, expect } from "vitest";
import { kstDayStart, kstDayEnd } from "./kstRange";

describe("kstRange", () => {
  it("한국 날짜 경계", () => {
    expect(kstDayStart("2026-10-14").toISOString()).toBe("2026-10-13T15:00:00.000Z");
    expect(kstDayEnd("2026-10-14").toISOString()).toBe("2026-10-14T14:59:59.999Z");
  });
  it("잘못된 형식은 throw", () => {
    expect(() => kstDayStart("2026/10/14")).toThrow();
    expect(() => kstDayEnd("abc")).toThrow();
    expect(() => kstDayStart("2026-02-31")).toThrow();
  });
});
