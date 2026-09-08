import { describe, expect, it } from "vitest";
import { normalizePhone, formatPhoneInput } from "./phone";

describe("phone normalization & formatting", () => {
  describe("normalizePhone valid cases (4건)", () => {
    it("1) 휴대폰 (01012345678)", () => {
      expect(normalizePhone("01012345678")).toBe("01012345678");
    });

    it("2) 하이픈 포함 휴대폰 (010-1234-5678)", () => {
      expect(normalizePhone("010-1234-5678")).toBe("01012345678");
    });

    it("3) 서울 지역번호 (02-123-4567)", () => {
      expect(normalizePhone("02-123-4567")).toBe("021234567");
    });

    it("4) 국제 전화번호 (+821012345678)", () => {
      expect(normalizePhone("+821012345678")).toBe("+821012345678");
    });
  });

  describe("normalizePhone invalid cases (4건)", () => {
    it("1) 문자 포함 (010-abcd-5678)", () => {
      expect(normalizePhone("010-abcd-5678")).toBeNull();
    });

    it("2) 6자리 짧은 번호 (010123)", () => {
      expect(normalizePhone("010123")).toBeNull();
    });

    it("3) + 뒤 짧음 (+12345)", () => {
      expect(normalizePhone("+12345")).toBeNull();
    });

    it("4) 중간에 + 포함 (010+12345678)", () => {
      expect(normalizePhone("010+12345678")).toBeNull();
    });
  });

  describe("formatPhoneInput", () => {
    it("formats 02 landline correctly (0212345678 -> 02-1234-5678)", () => {
      expect(formatPhoneInput("0212345678")).toBe("02-1234-5678");
      expect(formatPhoneInput("021234567")).toBe("02-123-4567");
    });

    it("formats 010 mobile correctly (01012345678 -> 010-1234-5678)", () => {
      expect(formatPhoneInput("01012345678")).toBe("010-1234-5678");
      expect(formatPhoneInput("010123")).toBe("010-123");
    });

    it("returns empty string for empty input", () => {
      expect(formatPhoneInput("")).toBe("");
    });
  });
});
