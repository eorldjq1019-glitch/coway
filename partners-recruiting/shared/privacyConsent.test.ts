import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { PRIVACY_CONSENT_VERSION, privacyConsentSections } from "./privacyConsent.js";
import {
  PRIVACY_CONSENT_VERSION as CLIENT_PRIVACY_CONSENT_VERSION,
  privacyConsentSections as clientPrivacyConsentSections,
} from "../client/src/lib/privacyConsent.js";

// 이동 전 client/src/lib/privacyConsent.ts 기준 SHA-256 해시값 (PL-BR1 장팀장렌탈 개정)
const EXPECTED_CONSENT_TEXT_HASH = "d0d7bfe97e4a0479bd59a477580331d95795c0def1e4a2586665eff7cdf28ae3";

describe("shared/privacyConsent", () => {
  it("문구 이동 전후 sha256(JSON.stringify(privacyConsentSections)) 해시가 정확히 일치한다", () => {
    const hash = createHash("sha256").update(JSON.stringify(privacyConsentSections)).digest("hex");
    expect(hash).toBe(EXPECTED_CONSENT_TEXT_HASH);
  });

  it("PRIVACY_CONSENT_VERSION 형식이 YYYY-MM-DD를 준수한다", () => {
    expect(PRIVACY_CONSENT_VERSION).toBeDefined();
    expect(PRIVACY_CONSENT_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("client/src/lib/privacyConsent 재수출이 동일한 객체/상수 참조를 제공한다 (===)", () => {
    expect(clientPrivacyConsentSections).toBe(privacyConsentSections);
    expect(CLIENT_PRIVACY_CONSENT_VERSION).toBe(PRIVACY_CONSENT_VERSION);
  });
});
