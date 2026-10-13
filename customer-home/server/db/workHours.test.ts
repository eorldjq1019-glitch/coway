import { describe, it, expect } from "vitest";
import { isWithinWorkHours } from "./workHours.js";

describe("isWithinWorkHours", () => {
  it("09:00~18:00 주간 근무 시간 검증", () => {
    expect(isWithinWorkHours("08:59", "09:00", "18:00")).toBe(false);
    expect(isWithinWorkHours("09:00", "09:00", "18:00")).toBe(true);
    expect(isWithinWorkHours("17:59", "09:00", "18:00")).toBe(true);
    expect(isWithinWorkHours("18:00", "09:00", "18:00")).toBe(false);
  });

  it("22:00~06:00 자정 넘김 야간 근무 시간 검증", () => {
    expect(isWithinWorkHours("23:00", "22:00", "06:00")).toBe(true);
    expect(isWithinWorkHours("05:59", "22:00", "06:00")).toBe(true);
    expect(isWithinWorkHours("12:00", "22:00", "06:00")).toBe(false);
  });

  it("설정 비었음(undefined / 빈문자열) 시 true (제한 없음)", () => {
    expect(isWithinWorkHours("12:00", undefined, undefined)).toBe(true);
    expect(isWithinWorkHours("12:00", "", "")).toBe(true);
    expect(isWithinWorkHours("12:00", "09:00", undefined)).toBe(true);
    expect(isWithinWorkHours("12:00", undefined, "18:00")).toBe(true);
  });

  it("잘못된 형식('9시') 시 true (제한 없음)", () => {
    expect(isWithinWorkHours("12:00", "9시", "18:00")).toBe(true);
    expect(isWithinWorkHours("12:00", "09:00", "18시")).toBe(true);
    expect(isWithinWorkHours("12:00", "9:00", "18:00")).toBe(true);
  });

  it("start == end 시 true (제한 없음)", () => {
    expect(isWithinWorkHours("12:00", "09:00", "09:00")).toBe(true);
  });
});
