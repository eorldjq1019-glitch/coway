import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  createConsultationRequest,
  createConsultationActivity,
  validateReferralCode,
  recordReferralUsage,
} = vi.hoisted(() => ({
  createConsultationRequest: vi.fn(),
  createConsultationActivity: vi.fn(),
  validateReferralCode: vi.fn(),
  recordReferralUsage: vi.fn(),
}));

vi.mock("./db", () => ({
  createConsultationRequest,
  createConsultationActivity,
  validateReferralCode,
  recordReferralUsage,
  getPublishedProducts: vi.fn(),
  listAllAdminProducts: vi.fn(),
  upsertProductCatalogItem: vi.fn(),
  deleteProductCatalogItem: vi.fn(),
  createAuditLog: vi.fn(),
  createMarkerClick: vi.fn(),
  getMarkerClickStats: vi.fn(),
  getConsultationRequestByPortalToken: vi.fn(),
  touchConsultationPortal: vi.fn(),
  updateConsultationRequest: vi.fn(),
  listConsultationRequests: vi.fn(),
  listConsultationActivities: vi.fn(),
  createCustomerNotificationJob: vi.fn(),
  listCustomerNotificationJobs: vi.fn(),
  updateCustomerNotificationJob: vi.fn(),
  createInstallationAssessment: vi.fn(),
  listInstallationAssessments: vi.fn(),
  updateInstallationAssessment: vi.fn(),
  createConsultationQuote: vi.fn(),
  listConsultationQuotes: vi.fn(),
  updateConsultationQuote: vi.fn(),
  createPrivacyRequest: vi.fn(),
  listPrivacyRequests: vi.fn(),
  updatePrivacyRequest: vi.fn(),
  createPromotionRule: vi.fn(),
  listPromotionRules: vi.fn(),
  updatePromotionRule: vi.fn(),
  createProductCompatibilityRule: vi.fn(),
  listProductCompatibilityRules: vi.fn(),
  updateProductCompatibilityRule: vi.fn(),
  createConversionExperiment: vi.fn(),
  listConversionExperiments: vi.fn(),
  updateConversionExperiment: vi.fn(),
  createConsultationQualityReview: vi.fn(),
  listConsultationQualityReviews: vi.fn(),
  createOrganizationUnit: vi.fn(),
  listOrganizationUnits: vi.fn(),
  createBusinessAccount: vi.fn(),
  listBusinessAccounts: vi.fn(),
  createContractHandoff: vi.fn(),
  listContractHandoffs: vi.fn(),
  updateContractHandoff: vi.fn(),
  createIntegrationSyncJob: vi.fn(),
  listIntegrationSyncJobs: vi.fn(),
  updateIntegrationSyncJob: vi.fn(),
  createOperationalIncident: vi.fn(),
  listOperationalIncidents: vi.fn(),
  updateOperationalIncident: vi.fn(),
  createRecoveryDrill: vi.fn(),
  listRecoveryDrills: vi.fn(),
  updateRecoveryDrill: vi.fn(),
  addScheduledPublicationRun: vi.fn(),
  getScheduledPublicationByTaskUid: vi.fn(),
  updateScheduledPublicationRun: vi.fn(),
  updateScheduledPublicationStatus: vi.fn(),
  createSharedRentalPlan: vi.fn(),
  getActiveSharedRentalPlan: vi.fn(),
  upsertSceneProductOrders: vi.fn(),
  getPublishedSceneProductOrders: vi.fn(),
  createCatalogTag: vi.fn(),
  updateCatalogTag: vi.fn(),
  listCatalogTags: vi.fn(),
  getCatalogTagUsage: vi.fn(),
  createMediaAsset: vi.fn(),
  listMediaAssets: vi.fn(),
  createPublicationVersion: vi.fn(),
  listPublicationVersions: vi.fn(),
  updatePublicationVersionStatus: vi.fn(),
  listOperatorNotifications: vi.fn(),
  listOperationNotes: vi.fn(),
  createOperationNote: vi.fn(),
  createScheduledPublication: vi.fn(),
  listScheduledPublications: vi.fn(),
  listScheduledPublicationRuns: vi.fn(),
  getConversionFunnelStats: vi.fn(),
  listAuditLogs: vi.fn(),
  getSystemConfig: vi.fn(),
  setSystemConfig: vi.fn(),
  listPublicSystemConfigs: vi.fn(),
  listAllSystemConfigs: vi.fn(),
  updateConsultationLeadStage: vi.fn(),
  listUsers: vi.fn(),
  updateUserRole: vi.fn(),
  getUserByOpenId: vi.fn(),
}));

import { appRouter } from "./routers";

function createContext() {
  return {
    user: null,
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
      phone: "010-1234-5678",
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
