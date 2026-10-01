import { describe, it, expect } from "vitest";
import { filterLeads, type LeadFilterInput } from "./leadFilterUtils";

describe("leadFilterUtils issuedReferralCode filtering tests", () => {
  const sampleLead: LeadFilterInput = {
    name: "홍길동",
    phone: "010-0000-0000",
    status: "new",
    priority: "normal",
    referralCode: "CWAAA111",
    issuedReferralCode: "CWBBB222",
  };

  it("filters lead by issuedReferralCode (case-insensitive)", () => {
    const results = filterLeads([sampleLead], "cwbbb222", "all", "all");
    expect(results).toHaveLength(1);
    expect(results[0]?.issuedReferralCode).toBe("CWBBB222");
  });

  it("filters lead by inbound referralCode (case-insensitive)", () => {
    const results = filterLeads([sampleLead], "cwaaa111", "all", "all");
    expect(results).toHaveLength(1);
    expect(results[0]?.referralCode).toBe("CWAAA111");
  });

  it("excludes lead when query does not match", () => {
    const results = filterLeads([sampleLead], "zzz", "all", "all");
    expect(results).toHaveLength(0);
  });

  it("passes all leads when query is empty string", () => {
    const results = filterLeads([sampleLead], "", "all", "all");
    expect(results).toHaveLength(1);
  });
});
