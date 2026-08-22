import { describe, expect, it } from "vitest";
import { filterLeads } from "./leadFilters";

const leads = [
  { name: "김코웨이", phone: "010-1111-2222", status: "new", priority: "urgent", assigneeName: "담당자A", referralCode: "SPRING" },
  { name: "이파트너", phone: "010-3333-4444", status: "contacted", priority: "normal", assigneeName: null, referralCode: null },
];

describe("lead filters", () => {
  it("filters by name, phone, assignee, and referral code", () => {
    expect(filterLeads(leads, "spring", "all", "all")).toHaveLength(1);
    expect(filterLeads(leads, "3333", "all", "all")).toHaveLength(1);
  });

  it("combines status and priority constraints", () => {
    expect(filterLeads(leads, "", "new", "urgent")).toHaveLength(1);
    expect(filterLeads(leads, "", "new", "normal")).toHaveLength(0);
  });
});
