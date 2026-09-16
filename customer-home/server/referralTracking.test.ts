import { beforeEach, describe, expect, it, vi } from "vitest";

const { createConsultationRequest, createConsultationActivity, validateReferralCode, recordReferralUsage, createConsultationAtomic } = vi.hoisted(() => {
  const ccr = vi.fn();
  return {
    createConsultationRequest: ccr, createConsultationActivity: vi.fn(), validateReferralCode: vi.fn(), recordReferralUsage: vi.fn(),
    createConsultationAtomic: vi.fn(async (i: any) => ({ id: (await ccr(i)) || "consultation-123", isDuplicate: false, portalToken: "pt-tok", portalExpiresAt: new Date(), confirmationToken: "ct-tok" })),
  };
});

vi.mock("./db", () => ({
  createConsultationRequest,
  createConsultationActivity,
  validateReferralCode,
  recordReferralUsage,
  queueLeadAutomations: vi.fn(), createOperatorNotification: vi.fn(), getPublishedProducts: vi.fn(), listAllAdminProducts: vi.fn(),
  upsertProductCatalogItem: vi.fn(), deleteProductCatalogItem: vi.fn(), createAuditLog: vi.fn(), createMarkerClick: vi.fn(),
  getMarkerClickStats: vi.fn(), getConsultationRequestByPortalToken: vi.fn(), touchConsultationPortal: vi.fn(), updateConsultationRequest: vi.fn(),
  listConsultationRequests: vi.fn(), listConsultationActivities: vi.fn(), createCustomerNotificationJob: vi.fn(), listCustomerNotificationJobs: vi.fn(),
  updateCustomerNotificationJob: vi.fn(), createInstallationAssessment: vi.fn(), listInstallationAssessments: vi.fn(), updateInstallationAssessment: vi.fn(),
  createConsultationQuote: vi.fn(), listConsultationQuotes: vi.fn(), updateConsultationQuote: vi.fn(), createPrivacyRequest: vi.fn(),
  listPrivacyRequests: vi.fn(), updatePrivacyRequest: vi.fn(), createPromotionRule: vi.fn(), listPromotionRules: vi.fn(),
  updatePromotionRule: vi.fn(), createProductCompatibilityRule: vi.fn(), listProductCompatibilityRules: vi.fn(), updateProductCompatibilityRule: vi.fn(),
  createConversionExperiment: vi.fn(), listConversionExperiments: vi.fn(), updateConversionExperiment: vi.fn(), createConsultationQualityReview: vi.fn(),
  listConsultationQualityReviews: vi.fn(), createOrganizationUnit: vi.fn(), listOrganizationUnits: vi.fn(), createBusinessAccount: vi.fn(),
  listBusinessAccounts: vi.fn(), createContractHandoff: vi.fn(), listContractHandoffs: vi.fn(), updateContractHandoff: vi.fn(),
  createIntegrationSyncJob: vi.fn(), listIntegrationSyncJobs: vi.fn(), updateIntegrationSyncJob: vi.fn(), createOperationalIncident: vi.fn(),
  listOperationalIncidents: vi.fn(), updateOperationalIncident: vi.fn(), createRecoveryDrill: vi.fn(), listRecoveryDrills: vi.fn(),
  updateRecoveryDrill: vi.fn(), addScheduledPublicationRun: vi.fn(), getScheduledPublicationByTaskUid: vi.fn(), updateScheduledPublicationRun: vi.fn(),
  updateScheduledPublicationStatus: vi.fn(), createSharedRentalPlan: vi.fn(), getActiveSharedRentalPlan: vi.fn(), upsertSceneProductOrders: vi.fn(),
  getPublishedSceneProductOrders: vi.fn(), createCatalogTag: vi.fn(), updateCatalogTag: vi.fn(), listCatalogTags: vi.fn(),
  getCatalogTagUsage: vi.fn(), createMediaAsset: vi.fn(), listMediaAssets: vi.fn(), createPublicationVersion: vi.fn(),
  listPublicationVersions: vi.fn(), updatePublicationVersionStatus: vi.fn(), listOperatorNotifications: vi.fn(), listOperationNotes: vi.fn(),
  createOperationNote: vi.fn(), createScheduledPublication: vi.fn(), listScheduledPublications: vi.fn(), listScheduledPublicationRuns: vi.fn(),
  getConversionFunnelStats: vi.fn(), listAuditLogs: vi.fn(), getSystemConfig: vi.fn(), setSystemConfig: vi.fn(),
  listPublicSystemConfigs: vi.fn(), listAllSystemConfigs: vi.fn(), updateConsultationLeadStage: vi.fn(),
  listUsers: vi.fn().mockResolvedValue([{ openId: "agent-1", role: "agent", branchId: "branch-a" }]), updateUserRole: vi.fn(), getUserByOpenId: vi.fn(),
}));

vi.mock("./db/syncFailures", () => ({
  recordSyncFailure: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./db/autoAssign", () => ({
  checkDuplicateLead: vi.fn().mockResolvedValue({ isDuplicate: false }),
  autoAssignLead: vi.fn().mockResolvedValue({ assigned: false, assigneeId: null }),
  getAutoAssignConfig: vi.fn().mockResolvedValue({ enabled: false, mode: "roundRobin", onlyOnDuty: true }),
  createConsultationAtomic,
}));
vi.mock("./db/autoAssign.js", () => ({
  checkDuplicateLead: vi.fn().mockResolvedValue({ isDuplicate: false }),
  autoAssignLead: vi.fn().mockResolvedValue({ assigned: false, assigneeId: null }),
  getAutoAssignConfig: vi.fn().mockResolvedValue({ enabled: false, mode: "roundRobin", onlyOnDuty: true }),
  createConsultationAtomic,
}));

vi.mock("./rateLimit", () => ({
  assertRateLimit: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./db/rateGuard", () => ({
  rateGuard: {
    checkPhoneRateGuard: vi.fn().mockResolvedValue({ allowed: true }),
  },
  checkPhoneRateGuard: vi.fn().mockResolvedValue({ allowed: true }),
  hashPhoneNumber: vi.fn((p) => p),
}));

vi.mock("./_core/supabase", () => ({
  getSupabaseClient: vi.fn(() => ({
    isConfigured: true,
    from: vi.fn(() => ({
      insert: vi.fn().mockResolvedValue({ data: [], error: null }),
    })),
  })),
  isSupabaseConfigured: vi.fn(() => true),
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      doc: vi.fn(() => ({
        get: vi.fn().mockResolvedValue({ exists: false, data: () => ({}) }),
        set: vi.fn().mockResolvedValue(undefined),
        update: vi.fn().mockResolvedValue(undefined),
      })),
    })),
  },
}));

import { appRouter } from "./routers";

function createContext() {
  return {
    user: { openId: "agent-1", role: "agent", branchId: "branch-a" },
    req: { ip: "127.0.0.1", protocol: "https", headers: {} },
    res: { clearCookie: vi.fn() },
  } as any;
}

describe("consultations referral tracking", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createConsultationRequest.mockResolvedValue("consultation-123");
    createConsultationActivity.mockResolvedValue(undefined);
  });

  const validPlan = {
    productIds: ["icon-ice-water-purifier", "noble-air-purifier"],
    monthlyTotal: 78900,
    term: "5년",
    budget: "7만원대",
  };

  const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  it("records referral usage when valid referral code is provided", async () => {
    validateReferralCode.mockResolvedValue({ valid: true, ownerName: "김파트너" });
    recordReferralUsage.mockResolvedValue("usage-456");

    const caller = appRouter.createCaller(createContext());
    const result = await caller.consultations.create({
      idempotencyKey: "11111111-1111-4111-8111-111111111111",
      name: "홍길동",
      phone: "010-1234-5678",
      preferredAt: futureDate,
      planJson: validPlan,
      referralCode: "COWAY123",
      consent: true,
    });

    expect(result.id).toBe("consultation-123");
    expect(createConsultationRequest).toHaveBeenCalledWith(expect.objectContaining({
      name: "홍길동",
      phone: "01012345678",
      planJson: validPlan,
    }));
    expect(validateReferralCode).toHaveBeenCalledWith("COWAY123");
    expect(recordReferralUsage).toHaveBeenCalledWith({
      referralCode: "COWAY123",
      consultationId: "consultation-123",
      customerName: "홍길동",
      monthlyTotal: 78900,
      productIds: ["icon-ice-water-purifier", "noble-air-purifier"],
    });
  });

  it("does not record referral usage if referral code is invalid but succeeds consultation", async () => {
    validateReferralCode.mockResolvedValue({ valid: false });

    const caller = appRouter.createCaller(createContext());
    const result = await caller.consultations.create({
      idempotencyKey: "22222222-2222-4222-8222-222222222222",
      name: "이순신",
      phone: "010-9876-5432",
      preferredAt: futureDate,
      planJson: validPlan,
      referralCode: "INVALID_CODE",
      consent: true,
    });

    expect(result.id).toBe("consultation-123");
    expect(validateReferralCode).toHaveBeenCalledWith("INVALID_CODE");
    expect(recordReferralUsage).not.toHaveBeenCalled();
  });

  it("does not invoke referral code validation when code is not provided", async () => {
    const caller = appRouter.createCaller(createContext());
    const result = await caller.consultations.create({
      idempotencyKey: "33333333-3333-4333-8333-333333333333",
      name: "강감찬",
      phone: "010-1111-2222",
      preferredAt: futureDate,
      planJson: validPlan,
      consent: true,
    });

    expect(result.id).toBe("consultation-123");
    expect(validateReferralCode).not.toHaveBeenCalled();
    expect(recordReferralUsage).not.toHaveBeenCalled();
  });

  it("silently succeeds consultation even if referral tracking fails", async () => {
    validateReferralCode.mockRejectedValue(new Error("Firestore connection error"));

    const caller = appRouter.createCaller(createContext());
    const result = await caller.consultations.create({
      idempotencyKey: "44444444-4444-4444-8444-444444444444",
      name: "을지문덕",
      phone: "010-3333-4444",
      preferredAt: futureDate,
      planJson: validPlan,
      referralCode: "ERROR_CODE",
      consent: true,
    });

    expect(result.id).toBe("consultation-123");
  });
});
