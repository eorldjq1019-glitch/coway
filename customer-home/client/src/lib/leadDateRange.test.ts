import { describe, it, expect } from "vitest";
import {
  quickRange,
  inRange,
  countByMonthKst,
  formatRangeName,
  LeadRange,
} from "./leadDateRange";

describe("leadDateRange", () => {
  const baseKst = "2026-10-19T12:00:00+09:00"; // Monday

  it("KST 경계 검증 (UTC 2026-10-18T15:00Z = 10-19 오늘에 포함, 14:59Z 는 어제)", () => {
    const todayRange = quickRange("today", baseKst);
    const yesterdayRange = quickRange("yesterday", baseKst);

    expect(todayRange).toEqual({
      kind: "day",
      from: "2026-10-19",
      to: "2026-10-19",
      mode: "today",
    });
    expect(yesterdayRange).toEqual({
      kind: "day",
      from: "2026-10-18",
      to: "2026-10-18",
      mode: "yesterday",
    });

    // 15:00Z + 9h = 24:00 (10-19 00:00 KST) -> 오늘
    expect(inRange("2026-10-18T15:00:00Z", todayRange)).toBe(true);
    expect(inRange("2026-10-18T15:00:00Z", yesterdayRange)).toBe(false);

    // 14:59Z + 9h = 23:59 (10-18 23:59 KST) -> 어제
    expect(inRange("2026-10-18T14:59:00Z", todayRange)).toBe(false);
    expect(inRange("2026-10-18T14:59:00Z", yesterdayRange)).toBe(true);
  });

  it("이번 주 월요일 시작 (2026-10-19 월요일이면 그날만)", () => {
    const mondayThisWeek = quickRange("thisWeek", "2026-10-19T10:00:00+09:00");
    expect(mondayThisWeek).toEqual({
      kind: "day",
      from: "2026-10-19",
      to: "2026-10-19",
      mode: "thisWeek",
    });

    const wednesdayThisWeek = quickRange("thisWeek", "2026-10-21T10:00:00+09:00");
    expect(wednesdayThisWeek).toEqual({
      kind: "day",
      from: "2026-10-19",
      to: "2026-10-21",
      mode: "thisWeek",
    });

    const sundayThisWeek = quickRange("thisWeek", "2026-10-25T23:59:59+09:00");
    expect(sundayThisWeek).toEqual({
      kind: "day",
      from: "2026-10-19",
      to: "2026-10-25",
      mode: "thisWeek",
    });
  });

  it("직접 범위 양끝 포함 검증", () => {
    const range: LeadRange = { kind: "day", from: "2026-10-01", to: "2026-10-19" };

    expect(inRange("2026-10-01T00:00:00+09:00", range)).toBe(true);
    expect(inRange("2026-10-19T23:59:59+09:00", range)).toBe(true);
    expect(inRange("2026-10-10T12:00:00+09:00", range)).toBe(true);
    expect(inRange("2026-09-30T23:59:59+09:00", range)).toBe(false);
    expect(inRange("2026-10-20T00:00:00+09:00", range)).toBe(false);
  });

  it("Timestamp·문자열·숫자 입력 처리 검증", () => {
    const todayRange = quickRange("today", baseKst);

    const firestoreTimestamp = {
      toDate: () => new Date("2026-10-19T15:30:00+09:00"),
    };
    const isoString = "2026-10-19T15:30:00+09:00";
    const numericEpoch = new Date("2026-10-19T15:30:00+09:00").getTime();
    const dateObj = new Date("2026-10-19T15:30:00+09:00");

    expect(inRange(firestoreTimestamp, todayRange)).toBe(true);
    expect(inRange(isoString, todayRange)).toBe(true);
    expect(inRange(numericEpoch, todayRange)).toBe(true);
    expect(inRange(dateObj, todayRange)).toBe(true);
    expect(inRange(null, todayRange)).toBe(false);
    expect(inRange(undefined, todayRange)).toBe(false);
    expect(inRange("invalid-date", todayRange)).toBe(false);
  });

  it("countByMonthKst 연도별 월 건수 집계", () => {
    const items = [
      { createdAt: "2026-10-01T10:00:00+09:00" },
      { createdAt: "2026-10-19T12:00:00+09:00" },
      { preferredAt: "2026-09-15T09:00:00+09:00" },
      { createdAt: "2025-10-01T10:00:00+09:00" }, // 다른 연도
    ];

    const counts = countByMonthKst(items, 2026);
    expect(counts).toEqual({ 10: 2, 9: 1 });
  });

  it("formatRangeName 범위 이름 포맷팅", () => {
    const now = "2026-10-19T12:00:00+09:00";

    expect(formatRangeName({ kind: "month", year: 2026, month: 10 })).toBe("2026년 10월");
    expect(formatRangeName({ kind: "month", year: 2026, month: "ALL" })).toBe("2026년 전체");

    expect(formatRangeName(quickRange("today", now), now)).toBe("오늘(10/19)");
    expect(formatRangeName(quickRange("yesterday", now), now)).toBe("어제(10/18)");

    const thisWeek = {
      kind: "day" as const,
      from: "2026-10-13",
      to: "2026-10-19",
      mode: "thisWeek" as const,
    };
    expect(formatRangeName(thisWeek, now)).toBe("이번 주(10/13~10/19)");

    const custom = {
      kind: "day" as const,
      from: "2026-10-01",
      to: "2026-10-19",
      mode: "custom" as const,
    };
    expect(formatRangeName(custom, now)).toBe("10/01~10/19");
  });
});
