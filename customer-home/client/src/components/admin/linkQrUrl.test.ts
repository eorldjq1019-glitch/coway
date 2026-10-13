import { describe, expect, it } from "vitest";
import { buildReferralUrl } from "./linkQrUrl";

const base = { code: "CWAB12", source: "instagram", medium: "cpc", campaign: "fall" };

describe("buildReferralUrl", () => {
  it("includes rc and campaign", () => {
    const u = buildReferralUrl("https://x.test", base);
    expect(u).toContain("rc=CWAB12");
    expect(u).toContain("utm_campaign=fall");
  });
  it("omits empty campaign", () => {
    expect(buildReferralUrl("https://x.test", { ...base, campaign: "" })).not.toContain("utm_campaign");
  });
  it("encodes spaces and Korean", () => {
    const u = buildReferralUrl("https://x.test", { ...base, code: "가 a" });
    expect(u).not.toContain(" ");
    expect(new URL(u).searchParams.get("rc")).toBe("가 a");
  });
});
