import { describe, it, expect } from "vitest";
import { isOnLeave, leaveStatus, leaveDays, cleanDate } from "./leavePeriod.js";

describe("shared/leavePeriod 단위 테스트", () => {
  const today = "2026-10-23";

  it("1. cleanDate: 달력 날짜 검증 및 공백 처리", () => {
    expect(cleanDate(" 2026-10-23 ")).toBe("2026-10-23");
    expect(cleanDate("")).toBeNull();
    expect(cleanDate("   ")).toBeNull();
    expect(cleanDate(null)).toBeNull();
    expect(cleanDate(undefined)).toBeNull();
    expect(cleanDate("2027-02-30")).toBeNull();
    expect(cleanDate("2026-13-01")).toBeNull();
    expect(cleanDate("invalid-date")).toBeNull();
    expect(cleanDate("2024-02-29")).toBe("2024-02-29");
    expect(cleanDate("2025-02-29")).toBeNull();
  });

  it("2. isOnLeave: 기존 데이터(from 없음) 판정", () => {
    expect(isOnLeave(null, "2026-10-23", today)).toBe(true);
    expect(isOnLeave(undefined, "2026-10-24", today)).toBe(true);
    expect(isOnLeave("  ", "2026-10-22", today)).toBe(false);
    expect(isOnLeave(null, null, today)).toBe(false);
    expect(isOnLeave(null, "2027-02-30", today)).toBe(false);
  });

  it("3. isOnLeave: 시작일(from)과 종료일(until)이 있는 기간 판정", () => {
    // 오늘 이전 시작, 오늘 이후 종료 -> onLeave
    expect(isOnLeave("2026-10-20", "2026-10-25", today)).toBe(true);
    // 오늘 시작, 오늘 종료 -> onLeave
    expect(isOnLeave("2026-10-23", "2026-10-23", today)).toBe(true);
    // 내일부터 시작 -> 미래 휴가 (오늘 배정 가능)
    expect(isOnLeave("2026-10-24", "2026-10-28", today)).toBe(false);
    // 어제 종료 -> 휴가 종료 (오늘 배정 가능)
    expect(isOnLeave("2026-10-18", "2026-10-22", today)).toBe(false);
  });

  it("4. leaveStatus 판정", () => {
    expect(leaveStatus(null, null, today)).toBe("none");
    expect(leaveStatus(null, "2027-02-30", today)).toBe("none");
    expect(leaveStatus("2026-10-20", "2026-10-22", today)).toBe("ended");
    expect(leaveStatus("2026-10-24", "2026-10-28", today)).toBe("scheduled");
    expect(leaveStatus("2026-10-20", "2026-10-25", today)).toBe("onLeave");
    // 기존 데이터(from 없음)
    expect(leaveStatus(null, "2026-10-25", today)).toBe("onLeave");
    expect(leaveStatus(" ", "2026-10-25", today)).toBe("onLeave");
    expect(leaveStatus(null, "2026-10-20", today)).toBe("ended");
  });

  it("5. leaveDays 일수 계산", () => {
    expect(leaveDays("2026-10-25", "2026-10-28")).toBe(4);
    expect(leaveDays("2026-10-25", "2026-10-25")).toBe(1);
    expect(leaveDays(null, "2026-10-28")).toBeNull();
    expect(leaveDays("2026-10-25", null)).toBeNull();
    expect(leaveDays("2026-10-28", "2026-10-25")).toBeNull();
    expect(leaveDays("2027-02-30", "2027-03-05")).toBeNull();
  });
});
