import { describe, it, expect, vi, beforeEach } from "vitest";

const mockSet = vi.fn();
const mockConsultationDoc = vi.fn(() => ({
  set: mockSet,
}));

vi.mock("./db/collections.js", () => ({
  consultationDoc: (id: string) => mockConsultationDoc(id),
}));

vi.mock("./db/partnerPortal.js", () => ({
  resolvePartnerBranchId: vi.fn().mockResolvedValue("branch-1"),
  generatePartnerPortalToken: vi.fn().mockReturnValue("sample-portal-token-string-12345"),
  recordPortalToken: vi.fn().mockResolvedValue(true),
}));

vi.mock("./db.js", () => ({
  approveConsultationAsPartner: vi.fn().mockResolvedValue({ partnerName: "테스트파트너", referralCode: "PCODE123" }),
  createAuditLog: vi.fn().mockResolvedValue(true),
  getOperationsLead: vi.fn(),
  listOperationsLeads: vi.fn(),
  addOperationsNote: vi.fn(),
  createLeadSurvey: vi.fn(),
  rejectConsultationAsPartner: vi.fn(),
  listStaffUsers: vi.fn(),
  listReferralCodes: vi.fn(),
  createReferralCode: vi.fn(),
  setReferralCodeEnabled: vi.fn(),
  listReferralUsages: vi.fn(),
  listOrganizationUnits: vi.fn(),
  generateReferralCode: vi.fn(),
  generateUniqueReferralCode: vi.fn(),
  updateOperationsLead: vi.fn(),
}));

vi.mock("./leadAccessHelpers.js", () => ({
  assertLeadAccessById: vi.fn().mockResolvedValue({ id: "consultation-1", branchId: "branch-1" }),
}));

import { partnerAdminRouter } from "./routers/partnerAdmin.js";

describe("partnerLinkStorage — 파트너 링크 평문 저장 제거", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("approvePartner 성공 시 consultationDoc에는 portalToken·portalUrl 키 없이 partnerPortalJti만 저장하고, 응답에는 portalToken·portalUrl이 포함됨", async () => {
    const caller = partnerAdminRouter.createCaller({
      user: {
        id: "user-1",
        openId: "admin-openid-12345",
        role: "manager",
        branchId: "branch-1",
      },
      branchScope: { kind: "only", ids: ["branch-1"] },
    } as any);

    const res = await caller.approvePartner({ consultationId: "consult-100" });

    // 1. Response contains portalToken and portalUrl
    expect(res).toHaveProperty("portalToken", "sample-portal-token-string-12345");
    expect(res).toHaveProperty("portalUrl", "/partner/p/sample-portal-token-string-12345");
    expect(res).toHaveProperty("smsText");

    // 2. DB consultationDoc.set arguments checked
    expect(mockConsultationDoc).toHaveBeenCalledWith("consult-100");
    expect(mockSet).toHaveBeenCalledTimes(1);

    const setArg = mockSet.mock.calls[0][0];
    expect(setArg).not.toHaveProperty("portalToken");
    expect(setArg).not.toHaveProperty("portalUrl");
    expect(setArg).toHaveProperty("partnerPortalJti");
    expect(typeof setArg.partnerPortalJti).toBe("string");
    expect(setArg.partnerPortalJti.length).toBeGreaterThan(0);
    expect(setArg).toHaveProperty("portalLinkSentAt", null);
  });
});
