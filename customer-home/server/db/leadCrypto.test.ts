import { describe, it, expect } from "vitest";
import {
  encryptLeadField,
  decryptLeadField,
  computePhoneHash,
  decryptLeadContact,
  maskDisplayName,
} from "./leadCrypto.js";

describe("leadCrypto", () => {
  it("encryptLeadField and decryptLeadField roundtrip", () => {
    const raw = "홍길동";
    const encrypted = encryptLeadField(raw);
    expect(encrypted.startsWith("enc:v1:")).toBe(true);
    const decrypted = decryptLeadField(encrypted);
    expect(decrypted).toBe(raw);
  });

  it("encryptLeadField is idempotent and does not double encrypt", () => {
    const raw = "홍길동";
    const enc1 = encryptLeadField(raw);
    const enc2 = encryptLeadField(enc1);
    expect(enc2).toBe(enc1);
  });

  it("handles phone numbers correctly", () => {
    const phone = "010-1234-5678";
    const encrypted = encryptLeadField(phone);
    expect(encrypted.startsWith("enc:v1:")).toBe(true);
    expect(decryptLeadField(encrypted)).toBe(phone);
  });

  it("allows legacy plaintext to pass through unchanged", () => {
    const legacyName = "이순신";
    const legacyPhone = "010-9876-5432";
    expect(decryptLeadField(legacyName)).toBe(legacyName);
    expect(decryptLeadField(legacyPhone)).toBe(legacyPhone);
  });

  it("returns empty string for falsy/non-string non-encrypted inputs", () => {
    expect(decryptLeadField(undefined)).toBe("");
    expect(decryptLeadField(null)).toBe("");
    expect(decryptLeadField(12345)).toBe("");
  });

  it("computePhoneHash is deterministic and HMAC keyed", () => {
    const phone = "01012345678";
    const hash1 = computePhoneHash(phone);
    const hash2 = computePhoneHash(phone);
    expect(hash1).toBe(hash2);
    expect(hash1.length).toBe(64); // sha256 hex
    expect(hash1).not.toBe(computePhoneHash("01087654321"));
  });

  it("decryptLeadField with corrupted payload throws when throwOnFail=true", () => {
    const corrupted = "enc:v1:badiv:badtag:badciphertext";
    expect(() => decryptLeadField(corrupted, true)).toThrow("[leadCrypto] 복호화 실패");
  });

  it("decryptLeadField with corrupted payload returns fallback when throwOnFail=false", () => {
    const corrupted = "enc:v1:badiv:badtag:badciphertext";
    expect(decryptLeadField(corrupted, false)).toBe("[복호화 오류]");
  });

  it("decryptLeadContact decrypts name and phone in an object", () => {
    const encryptedName = encryptLeadField("김철수");
    const encryptedPhone = encryptLeadField("010-1111-2222");
    const doc = {
      id: "doc-1",
      name: encryptedName,
      phone: encryptedPhone,
      branchId: "b-1",
    };

    const decrypted = decryptLeadContact(doc);
    expect(decrypted.name).toBe("김철수");
    expect(decrypted.phone).toBe("010-1111-2222");
    expect(decrypted.branchId).toBe("b-1");
  });

  it("maskDisplayName masks names according to specification", () => {
    expect(maskDisplayName("")).toBe("");
    expect(maskDisplayName("김")).toBe("김");
    expect(maskDisplayName("김철")).toBe("김*");
    expect(maskDisplayName("홍길동")).toBe("홍**");
    expect(maskDisplayName("남궁민수")).toBe("남***");
  });
});
