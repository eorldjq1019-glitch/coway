import { describe, expect, it } from "vitest";
import { assertSiteSettingsInput } from "./partnerSettingsGuard";

describe("assertSiteSettingsInput", () => {
  it("rejects invalid kakaoChannelUrl", () => {
    expect(() => assertSiteSettingsInput({ kakaoChannelUrl: "not a url" })).toThrow();
  });
  it("accepts valid url, empty string, and missing keys", () => {
    expect(() => assertSiteSettingsInput({ kakaoChannelUrl: "https://pf.kakao.com/_abc" })).not.toThrow();
    expect(() => assertSiteSettingsInput({ kakaoChannelUrl: "" })).not.toThrow();
    expect(() => assertSiteSettingsInput({})).not.toThrow();
  });
  it("rejects invalid messagingProvider", () => {
    expect(() => assertSiteSettingsInput({ messagingProvider: "bogus" })).toThrow();
  });
  it("rejects headline with 3 or more newlines", () => {
    expect(() => assertSiteSettingsInput({ heroHeadline: "a\nb\nc\nd" })).toThrow();
    expect(() => assertSiteSettingsInput({ heroHeadline: "a\nb\nc" })).not.toThrow();
  });
  it("rejects strings exceeding max length (41 chars)", () => {
    expect(() => assertSiteSettingsInput({ heroEyebrow: "a".repeat(41) })).toThrow();
    expect(() => assertSiteSettingsInput({ heroHeadline: "a".repeat(41) })).toThrow();
    expect(() => assertSiteSettingsInput({ heroStatLine: "a".repeat(81) })).toThrow();
  });
  it("rejects control characters in heroHeadline", () => {
    expect(() => assertSiteSettingsInput({ heroHeadline: "test\x00headline" })).toThrow();
    expect(() => assertSiteSettingsInput({ heroHeadline: "test\x07headline" })).toThrow();
  });
  it("rejects invalid weekdays (e.g. 7 or negative)", () => {
    expect(() => assertSiteSettingsInput({ applyLockedWeekdays: [7] })).toThrow();
    expect(() => assertSiteSettingsInput({ applyLockedWeekdays: [-1] })).toThrow();
    expect(() => assertSiteSettingsInput({ applyLockedWeekdays: [0, 1, 2, 3, 4, 5, 6] })).not.toThrow();
  });
  it("validates applyContactMethods", () => {
    expect(() => assertSiteSettingsInput({ applyContactMethods: [] })).toThrow("연락 방법은 최소 1개를 켜 두어야 합니다");
    expect(() => assertSiteSettingsInput({ applyContactMethods: ["팩스"] })).toThrow();
    expect(() => assertSiteSettingsInput({ applyContactMethods: ["카카오톡", "전화"] })).not.toThrow();
  });
});
