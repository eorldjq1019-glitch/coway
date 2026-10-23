import { describe, it, expect } from "vitest";
import { kstDayRangeIso, fmtKst, fmtRelativeKst } from "./adminDate";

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

  it("hourCycle h23 적용으로 00시 포맷팅 검증", () => {
    const result = fmtKst("2026-09-17T15:00:00Z"); // KST 2026-09-18 00:00:00
    expect(result).toContain("00:00");
  });
});

describe("fmtRelativeKst", () => {
  const baseNow = "2026-10-12T15:00:00+09:00"; // 2026-10-12 15:00 KST

  it("null / undefined / Invalid 이면 '-'", () => {
    expect(fmtRelativeKst(null, baseNow)).toBe("-");
    expect(fmtRelativeKst(undefined, baseNow)).toBe("-");
    expect(fmtRelativeKst("invalid", baseNow)).toBe("-");
  });

  it("오늘 시각 → '오늘 HH:mm'", () => {
    expect(fmtRelativeKst("2026-10-12T18:34:00+09:00", baseNow)).toBe("오늘 18:34");
  });

  it("어제 시각 → '어제 HH:mm'", () => {
    expect(fmtRelativeKst("2026-10-11T09:13:00+09:00", baseNow)).toBe("어제 09:13");
  });

  it("내일 시각 → '내일 HH:mm'", () => {
    expect(fmtRelativeKst("2026-10-13T09:00:00+09:00", baseNow)).toBe("내일 09:00");
  });

  it("올해 과거 시각 → 'M월 D일 HH:mm'", () => {
    expect(fmtRelativeKst("2026-10-09T11:52:00+09:00", baseNow)).toBe("10월 9일 11:52");
  });

  it("작년/그 전 시각 → 'YYYY.M.D HH:mm'", () => {
    expect(fmtRelativeKst("2025-10-09T11:52:00+09:00", baseNow)).toBe("2025.10.9 11:52");
  });

  it("자정 경계 (KST 00:00 직전과 직후, UTC 날짜와 다른 시각)", () => {
    // 2026-10-12T00:00:00+09:00 는 UTC 기준 2026-10-11T15:00:00Z
    // baseNow(10-12) 기준으로 10-12 00:01 은 오늘, 10-11 23:59 는 어제
    expect(fmtRelativeKst("2026-10-12T00:01:00+09:00", baseNow)).toBe("오늘 00:01");
    expect(fmtRelativeKst("2026-10-11T23:59:00+09:00", baseNow)).toBe("어제 23:59");
  });
});
