import { describe, it, expect } from "vitest";
import { TRPCError } from "@trpc/server";
import { isBusinessError, INBOX_BUSINESS_CODES } from "./inboxAllow.js";

describe("inboxAllow (단위)", () => {
  it("허용 목록의 TRPCError 는 true 를 반환한다", () => {
    for (const code of INBOX_BUSINESS_CODES) {
      const err = new TRPCError({ code, message: `Test ${code}` });
      expect(isBusinessError(err)).toBe(true);
    }
  });

  it("허용 목록 밖의 TRPCError 는 false 를 반환한다", () => {
    const conflict = new TRPCError({ code: "CONFLICT", message: "conflict" });
    const internal = new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "internal" });
    expect(isBusinessError(conflict)).toBe(false);
    expect(isBusinessError(internal)).toBe(false);
  });

  it("일반 Error 나 평범한 객체는 false 를 반환한다", () => {
    expect(isBusinessError(new Error("BAD_REQUEST"))).toBe(false);
    expect(isBusinessError({ code: "BAD_REQUEST" })).toBe(false);
    expect(isBusinessError({ code: "NOT_FOUND" })).toBe(false);
    expect(isBusinessError("BAD_REQUEST")).toBe(false);
    expect(isBusinessError(null)).toBe(false);
    expect(isBusinessError(undefined)).toBe(false);
    expect(isBusinessError({ code: 13 })).toBe(false);
  });
});
