import { describe, it, expect } from "vitest";
import { planEmailBackfill } from "./db/emailBackfillPlan.js";
import { encryptLeadField, decryptLeadField } from "./db/leadCrypto.js";

describe("planEmailBackfill", () => {
  it("case 1: email이 없거나 유효하지 않은 문자열이면 skip no_email", () => {
    expect(planEmailBackfill({ email: undefined })).toEqual({
      kind: "skip",
      reason: "no_email",
    });
    expect(planEmailBackfill({ email: null })).toEqual({
      kind: "skip",
      reason: "no_email",
    });
    expect(planEmailBackfill({ email: "" })).toEqual({
      kind: "skip",
      reason: "no_email",
    });
    expect(planEmailBackfill({ email: "   " })).toEqual({
      kind: "skip",
      reason: "no_email",
    });
    expect(planEmailBackfill({ email: 123 })).toEqual({
      kind: "skip",
      reason: "no_email",
    });
  });

  it("case 2: 이미 enc:v1: 암호문이면 skip already_encrypted", () => {
    const encrypted = encryptLeadField("a@b.com");
    expect(planEmailBackfill({ email: encrypted })).toEqual({
      kind: "skip",
      reason: "already_encrypted",
    });
  });

  it("case 3: isPurged가 true이면 skip purged (isPurged 우선)", () => {
    expect(planEmailBackfill({ email: "x@y.com", isPurged: true })).toEqual({
      kind: "skip",
      reason: "purged",
    });
  });

  it("case 4: 마스킹 플레이스홀더(***@***.***)이면 skip masked_placeholder", () => {
    expect(planEmailBackfill({ email: "***@***.***" })).toEqual({
      kind: "skip",
      reason: "masked_placeholder",
    });
  });

  it("case 5: 평문 이메일(대소문자/공백 포함)이면 encrypt 및 복호화 일치", () => {
    const result = planEmailBackfill({ email: "  Hong@Example.COM " });
    expect(result.kind).toBe("encrypt");
    if (result.kind === "encrypt") {
      expect(result.encrypted.startsWith("enc:v1:")).toBe(true);
      expect(decryptLeadField(result.encrypted)).toBe("hong@example.com");
    }
  });

  it("case 6: dec가 다른 값을 반환하면 email backfill verification failed 예외 발생", () => {
    expect(() =>
      planEmailBackfill(
        { email: "user@example.com" },
        encryptLeadField,
        () => "mismatched@example.com",
      ),
    ).toThrow("email backfill verification failed");
  });

  it("case 7: data가 undefined이면 skip no_email", () => {
    expect(planEmailBackfill(undefined)).toEqual({
      kind: "skip",
      reason: "no_email",
    });
  });
});
