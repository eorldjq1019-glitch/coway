import { describe, it, expect } from "vitest";
import {
  maskPhoneNumber,
  maskEmail,
  maskName,
  maskAddress,
  maskPii,
} from "./pii.js";

describe("shared/pii: PII Masking & Privacy Guard", () => {
  describe("maskPhoneNumber", () => {
    it("maskPhoneNumber correctly masks 10 and 11 digit phone numbers", () => {
      expect(maskPhoneNumber("01012345678")).toBe("010-****-5678");
      expect(maskPhoneNumber("010-1234-5678")).toBe("010-****-5678");
      expect(maskPhoneNumber("0212345678")).toBe("02-****-5678");
      expect(maskPhoneNumber("021234567")).toBe("021****4567");
    });

    it("returns **** for empty, null, undefined, or invalid phone numbers", () => {
      expect(maskPhoneNumber("")).toBe("****");
      expect(maskPhoneNumber("   ")).toBe("****");
      expect(maskPhoneNumber(null)).toBe("****");
      expect(maskPhoneNumber(undefined)).toBe("****");
      expect(maskPhoneNumber("123")).toBe("****");
      expect(maskPhoneNumber("invalid-phone")).toBe("****");
    });
  });

  describe("maskEmail", () => {
    it("maskEmail hides local part characters keeping domain", () => {
      expect(maskEmail("user@example.com")).toBe("us**@example.com");
      expect(maskEmail("ab@test.com")).toBe("a*@test.com");
      expect(maskEmail("no-at-sign")).toBe("*****");
      expect(maskEmail("")).toBe("*****");
    });
  });

  describe("maskName", () => {
    it("maskName masks middle characters for Korean and foreign names", () => {
      expect(maskName("홍길동")).toBe("홍*동");
      expect(maskName("김철")).toBe("김*");
      expect(maskName("남궁민수")).toBe("남**수");
    });

    it("handles short names correctly", () => {
      expect(maskName("홍")).toBe("*");
      expect(maskName("이")).toBe("*");
    });

    it("returns **** for empty, null, or undefined names", () => {
      expect(maskName("")).toBe("****");
      expect(maskName("   ")).toBe("****");
      expect(maskName(null)).toBe("****");
      expect(maskName(undefined)).toBe("****");
    });
  });

  describe("maskAddress", () => {
    it("maskAddress keeps city/gu and masks detailed address", () => {
      expect(maskAddress("서울시 강남구 역삼동 123-45")).toBe("서울시 강남구 *****");
      expect(maskAddress("부산 해운대구")).toBe("부산 ***");
      expect(maskAddress("")).toBe("");
    });
  });

  describe("maskPii", () => {
    it("maskPii recursively masks sensitive keys while keeping business keys intact", () => {
      const input = {
        orderId: "ORD-999",
        amount: 45000,
        customer: {
          name: "홍길동",
          phone: "010-9876-5432",
          email: "hong@gmail.com",
          address: "경기도 성남시 분당구 판교동 1",
        },
        tags: ["vip", "spring-event"],
        nested: [
          { contact: "01011112222", note: "VIP delivery" },
        ],
      };

      const masked = maskPii(input);

      expect(masked.orderId).toBe("ORD-999");
      expect(masked.amount).toBe(45000);
      expect(masked.customer.name).toBe("홍*동");
      expect(masked.customer.phone).toBe("010-****-5432");
      expect(masked.customer.email).toBe("ho**@gmail.com");
      expect(masked.customer.address).toBe("경기도 성남시 *****");
      expect(masked.tags).toEqual(["vip", "spring-event"]);
      expect(masked.nested[0].contact).toBe("010-****-2222");
      expect(masked.nested[0].note).toBe("VIP delivery");
    });

    it("maskPii safely handles null, undefined, and primitive types", () => {
      expect(maskPii(null)).toBeNull();
      expect(maskPii(undefined)).toBeUndefined();
      expect(maskPii(12345)).toBe(12345);
      expect(maskPii("010-2222-3333")).toBe("010-****-3333");
      expect(maskPii("plain text")).toBe("plain text");
    });
  });
});
