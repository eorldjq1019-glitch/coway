import { describe, expect, it } from "vitest";
import { leadTokenSchema } from "./leadToken.js";

describe("leadTokenSchema", () => {
  it("accepts valid token formats", () => {
    // base64url 32자
    const base64url32 = "abcdefghijklmnopqrstuvwxyzABCDEF";
    expect(base64url32.length).toBe(32);
    expect(leadTokenSchema.safeParse(base64url32).success).toBe(true);

    // uuid 36자
    const uuid36 = "123e4567-e89b-12d3-a456-426614174000";
    expect(uuid36.length).toBe(36);
    expect(leadTokenSchema.safeParse(uuid36).success).toBe(true);

    // 정확히 20자
    const len20 = "a".repeat(20);
    expect(leadTokenSchema.safeParse(len20).success).toBe(true);

    // 정확히 64자
    const len64 = "b".repeat(64);
    expect(leadTokenSchema.safeParse(len64).success).toBe(true);
  });

  it("rejects invalid token formats", () => {
    // 19자
    const len19 = "a".repeat(19);
    expect(leadTokenSchema.safeParse(len19).success).toBe(false);

    // 65자
    const len65 = "b".repeat(65);
    expect(leadTokenSchema.safeParse(len65).success).toBe(false);

    // 공백 포함
    const withWhitespace = "abcdefghij klmnopqrstuv";
    expect(leadTokenSchema.safeParse(withWhitespace).success).toBe(false);

    // ../etc/passwd
    const traversal = "../etc/passwd";
    expect(leadTokenSchema.safeParse(traversal).success).toBe(false);

    // 빈 문자열
    expect(leadTokenSchema.safeParse("").success).toBe(false);
  });
});
