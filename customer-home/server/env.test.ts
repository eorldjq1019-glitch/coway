import { describe, expect, it } from "vitest";
import { validateCoreEnv } from "./_core/env.js";

describe("Fail-Closed Production Environment Validation (M34b)", () => {
  const validProductionEnv: NodeJS.ProcessEnv = {
    NODE_ENV: "production",
    JWT_SECRET: "a-valid-jwt-secret-that-is-at-least-32-chars-long",
    FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({
      client_email: "service-account@coway-prod.iam.gserviceaccount.com",
      private_key: "-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgkqhkiG9w0BAQEFAASC...\n-----END PRIVATE KEY-----\n",
    }),
    PARTNER_PORTAL_SECRET: "a-valid-partner-portal-secret-32-chars-min",
    UPSTASH_REDIS_REST_URL: "https://example-redis.upstash.io",
    UPSTASH_REDIS_REST_TOKEN: "example_upstash_rest_token_xyz",
    SENSITIVE_ENVELOPE_KEY: Buffer.alloc(32, 1).toString("base64"),
  };

  it("passes validation when all required production variables are configured", () => {
    expect(() => validateCoreEnv(validProductionEnv)).not.toThrow();
  });

  it("throws with PARTNER_PORTAL_SECRET when missing or shorter than 32 chars in production", () => {
    const envMissing = { ...validProductionEnv, PARTNER_PORTAL_SECRET: "" };
    expect(() => validateCoreEnv(envMissing)).toThrow(/PARTNER_PORTAL_SECRET/);

    const envShort = { ...validProductionEnv, PARTNER_PORTAL_SECRET: "too-short-secret" };
    expect(() => validateCoreEnv(envShort)).toThrow(/PARTNER_PORTAL_SECRET/);
  });

  it("throws with UPSTASH_REDIS_REST_URL when missing in production", () => {
    const envMissing = { ...validProductionEnv, UPSTASH_REDIS_REST_URL: "" };
    expect(() => validateCoreEnv(envMissing)).toThrow(/UPSTASH_REDIS_REST_URL/);
  });

  it("throws with UPSTASH_REDIS_REST_TOKEN when missing in production", () => {
    const envMissing = { ...validProductionEnv, UPSTASH_REDIS_REST_TOKEN: "" };
    expect(() => validateCoreEnv(envMissing)).toThrow(/UPSTASH_REDIS_REST_TOKEN/);
  });

  it("throws with SENSITIVE_ENVELOPE_KEY when missing or invalid base64 in production", () => {
    const envMissing = { ...validProductionEnv, SENSITIVE_ENVELOPE_KEY: "" };
    expect(() => validateCoreEnv(envMissing)).toThrow(/SENSITIVE_ENVELOPE_KEY/);

    const envInvalidLength = { ...validProductionEnv, SENSITIVE_ENVELOPE_KEY: Buffer.alloc(16).toString("base64") };
    expect(() => validateCoreEnv(envInvalidLength)).toThrow(/SENSITIVE_ENVELOPE_KEY/);
  });

  it("throws with JWT_SECRET and FIREBASE_SERVICE_ACCOUNT_JSON when missing", () => {
    const envMissingJwt = { ...validProductionEnv, JWT_SECRET: "" };
    expect(() => validateCoreEnv(envMissingJwt)).toThrow(/JWT_SECRET/);

    const envMissingSa = { ...validProductionEnv, FIREBASE_SERVICE_ACCOUNT_JSON: "" };
    expect(() => validateCoreEnv(envMissingSa)).toThrow(/FIREBASE_SERVICE_ACCOUNT_JSON/);
  });

  it("throws when NODE_ENV=production and VITEST is present (MFA bypass prevention)", () => {
    const envWithVitest = {
      ...validProductionEnv,
      VITEST: "1",
    };
    expect(() => validateCoreEnv(envWithVitest)).toThrow("테스트 플래그가 프로덕션에서 감지됨");
  });
});
