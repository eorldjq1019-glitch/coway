import { describe, expect, it } from "vitest";
import { formatKoreanMobilePhone, getConsultationProgress, validateConsultationForm } from "./consultationForm";

describe("consultation form helpers", () => {
  it("formats a Korean mobile number while preserving only digits", () => {
    expect(formatKoreanMobilePhone("01012345678")).toBe("010-1234-5678");
    expect(formatKoreanMobilePhone("010 1234-5678x")).toBe("010-1234-5678");
  });

  it("returns clear errors for incomplete consultation requests", () => {
    expect(validateConsultationForm({ name: "김", phone: "010-1", preferredTime: "", preferredTimeSlot: "", preferredContactMethod: "", consent: false })).toMatchObject({ name: expect.any(String), phone: expect.any(String), preferredTime: expect.any(String), preferredTimeSlot: expect.any(String), preferredContactMethod: expect.any(String), consent: expect.any(String) });
  });

  it("calculates completion from the required conversion inputs", () => {
    expect(getConsultationProgress({ name: "김코웨이", phone: "010-1234-5678", preferredTime: "오전 9시~12시", preferredTimeSlot: "오전 9시~10시", preferredContactMethod: "전화", consent: true })).toEqual({ completed: 5, total: 5, percent: 100 });
  });
});
