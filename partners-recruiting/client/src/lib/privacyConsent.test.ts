import { describe, expect, it } from "vitest";
import { privacyConsentSections, resolveConsentToggle } from "./privacyConsent";

describe("privacy consent workflow", () => {
  it("requires the details modal before a first consent", () => {
    expect(resolveConsentToggle(false, true)).toEqual({ consent: false, shouldOpenPrivacy: true });
  });

  it("allows toggle after the detail acknowledgement", () => {
    expect(resolveConsentToggle(true, true)).toEqual({ consent: true, shouldOpenPrivacy: false });
    expect(resolveConsentToggle(true, false)).toEqual({ consent: false, shouldOpenPrivacy: false });
  });

  it("contains clear retention and refusal information", () => {
    expect(privacyConsentSections.map((section) => section.title)).toEqual(["수집·이용 항목", "수집·이용 목적", "보유·이용 기간", "동의 거부권 및 불이익"]);
    expect(privacyConsentSections[2].content).toContain("5년");
    expect(privacyConsentSections[2].content).not.toContain("1년");
  });
});
