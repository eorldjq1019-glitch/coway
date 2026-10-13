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
});
