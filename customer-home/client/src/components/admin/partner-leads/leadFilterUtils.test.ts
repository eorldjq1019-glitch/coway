import { describe, expect, it } from "vitest";
import { filterLeads, type LeadFilterInput } from "./leadFilterUtils.js";

describe("leadFilterUtils tests", () => {
  const dummyLeads: LeadFilterInput[] = [
    {
      name: "홍길동",
      phone: "010-1111-2222",
      status: "new",
      priority: "normal",
      partnerApprovalStatus: "approved",
    },
    {
      name: "이순신",
      phone: "010-3333-4444",
      status: "contacted",
      priority: "high",
      partnerApprovalStatus: "rejected",
    },
    {
      name: "강감찬",
      phone: "010-5555-6666",
      status: "new",
      priority: "low",
      partnerApprovalStatus: "pending",
    },
  ];

  it("status='approved' matches partnerApprovalStatus approved", () => {
    const res = filterLeads(dummyLeads, "", "approved", "all");
    expect(res).toHaveLength(1);
    expect(res[0].name).toBe("홍길동");
  });

  it("status='rejected' matches partnerApprovalStatus rejected", () => {
    const res = filterLeads(dummyLeads, "", "rejected", "all");
    expect(res).toHaveLength(1);
    expect(res[0].name).toBe("이순신");
  });

  it("status='new' matches lead.status new", () => {
    const res = filterLeads(dummyLeads, "", "new", "all");
    expect(res).toHaveLength(2);
    expect(res.map((r) => r.name)).toEqual(["홍길동", "강감찬"]);
  });
});
