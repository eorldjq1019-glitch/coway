import { describe, expect, it } from "vitest";
import { consultationInputSchema, referralCodeInputSchema, trackingEventSchema } from "./partnersSchemas";

describe("partner operation input schemas", () => {
  it("accepts a valid consented consultation request", () => {
    const result = consultationInputSchema.safeParse({
      name: "홍길동",
      phone: "010-1234-5678",
      preferredTime: "오후 3시~6시",
      preferredTimeSlot: "오후 4시~5시",
      preferredContactMethod: "문자 메시지",
      referralCode: "PARTNER01",
      utmSource: "kakao",
      consent: true,
      idempotencyKey: "123e4567-e89b-12d3-a456-426614174000",
    });

    expect(result.success).toBe(true);
  });

  it("rejects a consultation request without privacy consent", () => {
    const result = consultationInputSchema.safeParse({ name: "홍길동", phone: "010-1234-5678", preferredTime: "오전 9시~12시", preferredTimeSlot: "오전 10시~11시", preferredContactMethod: "전화", consent: false });
    expect(result.success).toBe(false);
  });

  it("세부 시간대 없이도 파싱 성공하며, 선호 연락 방법이 없거나 올바르지 않으면 거부한다", () => {
    expect(consultationInputSchema.safeParse({ name: "홍길동", phone: "010-1234-5678", preferredTime: "오전 9시~12시", preferredContactMethod: "전화", consent: true, idempotencyKey: "123e4567-e89b-12d3-a456-426614174000" }).success).toBe(true);
    expect(consultationInputSchema.safeParse({ name: "홍길동", phone: "010-1234-5678", preferredTime: "오전 9시~12시", preferredTimeSlot: "오전 10시~11시", preferredContactMethod: "이메일", consent: true, idempotencyKey: "123e4567-e89b-12d3-a456-426614174000" }).success).toBe(false);
  });

  it("normalizes valid referral codes and rejects invalid characters", () => {
    expect(referralCodeInputSchema.parse({ code: "partner_01", label: "강남 지점" }).code).toBe("PARTNER_01");
    expect(referralCodeInputSchema.safeParse({ code: "bad code!", label: "강남 지점" }).success).toBe(false);
  });

  it("accepts privacy-safe conversion metadata", () => {
    expect(trackingEventSchema.safeParse({ eventType: "cta_click", path: "/strength", visitorId: "1e270f11-a8fa-4a1b-a988-9924d09e220d", referralCode: "PARTNER01" }).success).toBe(true);
  });

  it("accepts valid idempotencyKey UUID and rejects invalid string", () => {
    const valid = consultationInputSchema.safeParse({
      name: "홍길동", phone: "010-1234-5678", preferredTime: "오후 3시~6시", preferredTimeSlot: "오후 4시~5시",
      preferredContactMethod: "문자 메시지", consent: true, idempotencyKey: "123e4567-e89b-12d3-a456-426614174000",
    });
    expect(valid.success).toBe(true);

    const invalid = consultationInputSchema.safeParse({
      name: "홍길동", phone: "010-1234-5678", preferredTime: "오후 3시~6시", preferredTimeSlot: "오후 4시~5시",
      preferredContactMethod: "문자 메시지", consent: true, idempotencyKey: "not-a-uuid",
    });
    expect(invalid.success).toBe(false);
  });
});
