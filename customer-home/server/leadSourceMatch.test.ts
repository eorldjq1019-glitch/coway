import { describe, expect, it } from "vitest";
import { sourceMatches, partnerLeadFields } from "./leadSourceMatch.js";

describe("leadSourceMatch tests", () => {
  it("sourceMatches tests", () => {
    expect(sourceMatches("partner_application", "partner")).toBe(true);
    expect(sourceMatches("partner", "partner")).toBe(true);
    expect(sourceMatches("home_tour", "partner")).toBe(false);
    expect(sourceMatches("home_tour", "home_tour")).toBe(true);
    expect(sourceMatches(null, "partner")).toBe(false);
  });

  it("partnerLeadFields default values", () => {
    const fields = partnerLeadFields({});
    expect(fields).toEqual({
      priority: "normal",
      resultType: null,
      preferredContactMethod: "전화",
      partnerApprovalStatus: "pending",
      issuedReferralCode: null,
      utmSource: null,
      utmMedium: null,
      utmCampaign: null,
      utmContent: null,
      noResponseCount: 0,
      nextFollowUpAt: null,
      duplicateCount: 1,
    });
  });

  it("partnerLeadFields with values", () => {
    const fields = partnerLeadFields({
      priority: "high",
      partnerApprovalStatus: "approved",
      noResponseCount: "3", // not a number -> should default to 0
    });
    expect(fields.priority).toBe("high");
    expect(fields.partnerApprovalStatus).toBe("approved");
    expect(fields.noResponseCount).toBe(0);
  });
});
