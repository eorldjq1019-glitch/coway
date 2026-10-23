import { describe, it, expect } from "vitest";
import { OPERATING_HOURS, OPERATING_NOTICE } from "./operatingHours";

describe("operatingHours shared constants", () => {
  it("defines standard operating hours matching PL-C25 requirements", () => {
    expect(OPERATING_HOURS.start).toBe("09:00");
    expect(OPERATING_HOURS.end).toBe("17:00");
    expect(OPERATING_HOURS.replyWithinMinutes).toBe(30);
    expect(OPERATING_HOURS.closedOnWeekendsAndHolidays).toBe(true);
  });

  it("defines customer notice message matching exact policy", () => {
    expect(OPERATING_NOTICE).toBe(
      "상담 운영: 평일 09:00~17:00 · 접수 후 30분 이내 연락 · 주말·공휴일은 다음 영업일에 연락드립니다."
    );
  });
});
