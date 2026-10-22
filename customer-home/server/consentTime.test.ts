import { describe, expect, it } from "vitest";
import { toConsentDate } from "./db/consentTime.js";

describe("toConsentDate", () => {
  it("Date·Timestamp·유효 문자열은 Date 로 해석한다", () => {
    const d = new Date("2026-09-01T10:00:00Z");
    expect(toConsentDate(d)).toBe(d);
    expect(toConsentDate({ toDate: () => d })).toBe(d);
    expect(toConsentDate("2026-09-01T10:00:00Z")?.getTime()).toBe(d.getTime());
    expect(toConsentDate("2026-09-01T19:00:00+09:00")?.getTime()).toBe(d.getTime());
    expect(toConsentDate("2026-09-01")).not.toBeNull();
    expect(toConsentDate("2026-09-01T00:00:00+09:00")).not.toBeNull();
  });

  it("해석할 수 없는 값은 null 이다", () => {
    for (const v of [null, undefined, "", 0, "abc", "2026-13-45", "2026-02-30", "2026-02-30T10:00:00Z", new Date(NaN)]) {
      expect(toConsentDate(v)).toBeNull();
    }
  });
});
