import { describe, it, expect } from "vitest";
import { getNextBusinessDay } from "../client/src/lib/hqIntakeCopy.js";
import { ymdKst } from "../shared/kst.js";

describe("server/hqStatus: KST 16시 경계 및 익영업일/공휴일 롤오버 검증", () => {
  it("1. KST 15:59 접수 건은 익일(금요일) 설치기사 배정 예정", () => {
    // 2026-09-03 Thu 15:59 KST (UTC 06:59)
    const thuBeforeCutoff = new Date("2026-09-03T06:59:00.000Z");
    const nextDay = getNextBusinessDay(thuBeforeCutoff);
    expect(ymdKst(nextDay)).toBe("2026-09-04");
  });

  it("2. KST 16:00 경계값 접수 건은 다음 영업일(월요일)로 기산", () => {
    // 2026-09-03 Thu 16:00 KST (UTC 07:00)
    const thuAtCutoff = new Date("2026-09-03T07:00:00.000Z");
    const nextDay = getNextBusinessDay(thuAtCutoff);
    expect(ymdKst(nextDay)).toBe("2026-09-07");
  });

  it("3. 금요일 16시 이후 접수 건은 주말 건너뛰고 월요일 배정", () => {
    // 2026-09-04 Fri 16:30 KST (UTC 07:30)
    const friAfterCutoff = new Date("2026-09-04T07:30:00.000Z");
    const nextDay = getNextBusinessDay(friAfterCutoff);
    expect(ymdKst(nextDay)).toBe("2026-09-07");
  });

  it("4. 월요일이 공휴일인 경우 krHolidays.json을 반영하여 화요일로 롤오버", () => {
    // 2026-08-14 Fri 16:30 KST (2026-08-15 Sat, 2026-08-17 Mon substitute holiday)
    const holidayWeekendFri = new Date("2026-08-14T07:30:00.000Z");
    const nextDay = getNextBusinessDay(holidayWeekendFri);
    expect(ymdKst(nextDay)).toBe("2026-08-18");
  });
});