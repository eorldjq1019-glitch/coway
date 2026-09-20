import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { encryptLeadField, decryptLeadField } from "./leadCrypto.js";

describe("leadCrypto", () => {
  const originalEnvKey = process.env.SENSITIVE_ENVELOPE_KEY;

  beforeEach(() => {
    process.env.SENSITIVE_ENVELOPE_KEY = "test-sensitive-envelope-key-for-partners-recruiting-32bytes!";
  });

  afterEach(() => {
    if (originalEnvKey !== undefined) {
      process.env.SENSITIVE_ENVELOPE_KEY = originalEnvKey;
    } else {
      delete process.env.SENSITIVE_ENVELOPE_KEY;
    }
  });

  it("encrypts and decrypts round-trip correctly", () => {
    const plainName = "홍길동";
    const plainPhone = "010-1234-5678";

    const encName = encryptLeadField(plainName);
    const encPhone = encryptLeadField(plainPhone);

    expect(encName).toMatch(/^enc:v1:[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]+$/);
    expect(encPhone).toMatch(/^enc:v1:[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]+$/);

    expect(decryptLeadField(encName)).toBe(plainName);
    expect(decryptLeadField(encPhone)).toBe(plainPhone);
  });

  it("generates different ciphertexts for identical input due to random IV", () => {
    const plain = "010-9999-8888";
    const enc1 = encryptLeadField(plain);
    const enc2 = encryptLeadField(plain);

    expect(enc1).not.toBe(enc2);
    expect(decryptLeadField(enc1)).toBe(plain);
    expect(decryptLeadField(enc2)).toBe(plain);
  });

  it("returns legacy plain text as-is when input does not start with enc:v1:", () => {
    expect(decryptLeadField("홍길동")).toBe("홍길동");
    expect(decryptLeadField("010-1234-5678")).toBe("010-1234-5678");
    expect(decryptLeadField("legacy-plain-string")).toBe("legacy-plain-string");
  });

  it("handles empty or non-string values gracefully", () => {
    expect(encryptLeadField("")).toBe("");
    expect(decryptLeadField("")).toBe("");
    expect(decryptLeadField(null)).toBe("");
    expect(decryptLeadField(undefined)).toBe("");
    expect(decryptLeadField(12345)).toBe("");
  });

  it("works with 64-character hex key", () => {
    process.env.SENSITIVE_ENVELOPE_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    const plain = "김철수";
    const encrypted = encryptLeadField(plain);
    expect(encrypted).toMatch(/^enc:v1:/);
    expect(decryptLeadField(encrypted)).toBe(plain);
  });

  it("throws error when SENSITIVE_ENVELOPE_KEY is not set", () => {
    delete process.env.SENSITIVE_ENVELOPE_KEY;
    expect(() => encryptLeadField("test")).toThrow("SENSITIVE_ENVELOPE_KEY 환경변수가 설정되지 않았습니다.");
  });
});
