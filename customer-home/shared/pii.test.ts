import { describe, it, expect } from "vitest";
import {
  maskPhoneNumber,
  maskEmail,
  maskName,
  maskAddress,
  maskPii,
} from "./pii.js";

describe("shared/pii: PII Masking & Privacy Guard", () => {
  it("maskPhoneNumber correctly masks 10 and 11 digit phone numbers", () => {
    expect(maskPhoneNumber("01012345678")).toBe("010-****-5678");
    expect(maskPhoneNumber("010-1234-5678")).toBe("010-****-5678");
    expect(maskPhoneNumber("021234567")).toBe("021****4567");
    expect(maskPhoneNumber("")).toBe("");
  });

  it("maskEmail hides local part characters keeping domain", () => {
    expect(maskEmail("user@example.com")).toBe("us**@example.com");
    expect(maskEmail("ab@test.com")).toBe("a*@test.com");
    expect(maskEmail("no-at-sign")).toBe("*****");
    expect(maskEmail("")).toBe("*****");
  });

  it("maskName masks middle characters for Korean and foreign names", () => {
    expect(maskName("홍길동")).toBe("홍*동");
    expect(maskName("김철")).toBe("김*");
    expect(maskName("남궁민수")).toBe("남**수");
    expect(maskName("")).toBe("");
  });

  it("maskAddress keeps city/gu and masks detailed address", () => {
    expect(maskAddress("서울시 강남구 역삼동 123-45")).toBe("서울시 강남구 *****");
    expect(maskAddress("부산 해운대구")).toBe("부산 ***");
    expect(maskAddress("")).toBe("");
  });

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
