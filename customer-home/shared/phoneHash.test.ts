import { describe, it, expect, afterEach } from "vitest";
import { computePhoneHashWithKey, tryComputePhoneHash } from "./phoneHash.js";
import { computePhoneHash } from "../server/db/leadCrypto.js";

describe("phoneHash", () => {
  const originalEnv = process.env.SENSITIVE_ENVELOPE_KEY;

  afterEach(() => {
    if (originalEnv !== undefined) {
      process.env.SENSITIVE_ENVELOPE_KEY = originalEnv;
    } else {
      delete process.env.SENSITIVE_ENVELOPE_KEY;
    }
  });

  it("같은 번호·같은 키 → leadCrypto.computePhoneHash 와 tryComputePhoneHash 결과 동일(64자 hex)", () => {
    const testKey = "test-envelope-key-secret-1234567890";
    process.env.SENSITIVE_ENVELOPE_KEY = testKey;
    const phone = "01012345678";
    const fromLeadCrypto = computePhoneHash(phone);
    const fromTryCompute = tryComputePhoneHash(phone);
    expect(fromTryCompute).toBe(fromLeadCrypto);
    expect(fromTryCompute).toHaveLength(64);
    expect(fromTryCompute).toMatch(/^[0-9a-f]{64}$/);
  });

  it("키 없음 → tryComputePhoneHash null(예외 없음)", () => {
    delete process.env.SENSITIVE_ENVELOPE_KEY;
    expect(() => {
      const res = tryComputePhoneHash("01012345678");
      expect(res).toBeNull();
    }).not.toThrow();
  });

  it("'010-1234-5678' 과 '01012345678' 이 같은 해시", () => {
    const testKey = "test-envelope-key-secret-1234567890";
    process.env.SENSITIVE_ENVELOPE_KEY = testKey;
    const hashWithHyphen = tryComputePhoneHash("010-1234-5678");
    const hashDigitsOnly = tryComputePhoneHash("01012345678");
    expect(hashWithHyphen).not.toBeNull();
    expect(hashWithHyphen).toBe(hashDigitsOnly);
    expect(computePhoneHashWithKey("01012345678", testKey)).toBe(hashWithHyphen);
  });
});
