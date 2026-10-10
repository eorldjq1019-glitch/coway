import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { hashLeadToken } from "./tokenHash.js";

describe("tokenHash", () => {
  const originalEnv = process.env.SENSITIVE_ENVELOPE_KEY;

  beforeEach(() => {
    process.env.SENSITIVE_ENVELOPE_KEY = "test-secret-key-12345678901234567890";
  });

  afterEach(() => {
    process.env.SENSITIVE_ENVELOPE_KEY = originalEnv;
  });

  it("produces deterministic 64-hex HMAC hash for same input", () => {
    const raw = "sampleToken" + "123456";
    const h1 = hashLeadToken(raw);
    const h2 = hashLeadToken(raw);
    expect(h1).toEqual(h2);
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
  });

  it("produces different hashes for different inputs", () => {
    const raw1 = "tokenA" + "123456";
    const raw2 = "tokenB" + "123456";
    expect(hashLeadToken(raw1)).not.toEqual(hashLeadToken(raw2));
  });

  it("throws error when SENSITIVE_ENVELOPE_KEY is missing or empty", () => {
    delete process.env.SENSITIVE_ENVELOPE_KEY;
    expect(() => hashLeadToken("someToken" + "123456")).toThrow(/SENSITIVE_ENVELOPE_KEY/);
    process.env.SENSITIVE_ENVELOPE_KEY = "";
    expect(() => hashLeadToken("someToken" + "123456")).toThrow(/SENSITIVE_ENVELOPE_KEY/);
  });
});
