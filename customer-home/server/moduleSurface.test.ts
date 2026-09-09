import { describe, it, expect } from "vitest";
import * as db from "./db.js";
import type * as business from "./db/business.js";
import type * as admin from "./db/admin.js";

describe("M32: db.ts 모듈 서피스 무결성 검증 (moduleSurface.test.ts)", () => {
  it("1. business 도메인 서피스 타입 바인딩 확인", () => {
    // business.ts 도메인 타입 서피스 검증
    const dummyPlan: Partial<business.SharedRentalPlan> = {
      id: "plan-1",
      token: "tok-1",
      monthlyTotal: 18900,
    };
    expect(dummyPlan.id).toBe("plan-1");

    const dummyPromo: Partial<business.PromotionRule> = {
      id: "promo-1",
      name: "여름 프로모션",
      status: "active",
    };
    expect(dummyPromo.status).toBe("active");
  });

  it("2. admin 도메인 서피스 함수 및 WORM 감사로그 바인딩 확인", () => {
    // admin.ts 도메인 핵심 함수 surface 검증
    expect(typeof db.getUserByOpenId).toBe("function");
    expect(typeof db.listUsers).toBe("function");
    expect(typeof db.createAuditLog).toBe("function");
    expect(typeof db.listAuditLogs).toBe("function");
    expect(typeof db.getSystemConfig).toBe("function");
    expect(typeof db.setSystemConfig).toBe("function");
    expect(typeof db.listAllSystemConfigs).toBe("function");
    expect(typeof db.listPublicSystemConfigs).toBe("function");
  });

  it("3. 카탈로그 및 CRM/추천인 도메인 서피스 함수 확인", () => {
    expect(typeof db.upsertProductCatalogItem).toBe("function");
    expect(typeof db.createConsultationRequest).toBe("function");
    expect(typeof db.getConsultationRequestById).toBe("function");
    expect(typeof db.validateReferralCode).toBe("function");
    expect(typeof db.recordReferralUsage).toBe("function");
  });

  it("4. business.ts 런타임 export 키 전수 일치 확인 (M33e 분리 전/후 무결성)", async () => {
    const bMod = await import("./db/business.js");
    const actualKeys = Object.keys(bMod).sort();
    const expectedKeys = [
      "createBusinessAccount",
      "createContractHandoff",
      "createConversionExperiment",
      "createIntegrationSyncJob",
      "createOperationalIncident",
      "createOrganizationUnit",
      "createProductCompatibilityRule",
      "createPromotionRule",
      "createRecoveryDrill",
      "createSharedRentalPlan",
      "deleteOrganizationUnit",
      "getActiveSharedRentalPlan",
      "isSharePlanExpired",
      "listBusinessAccounts",
      "listContractHandoffs",
      "listConversionExperiments",
      "listIntegrationSyncJobs",
      "listOperationalIncidents",
      "listOrganizationUnits",
      "listProductCompatibilityRules",
      "listPromotionRules",
      "listRecoveryDrills",
      "updateContractHandoff",
      "updateConversionExperiment",
      "updateIntegrationSyncJob",
      "updateOperationalIncident",
      "updateOrganizationUnit",
      "updateProductCompatibilityRule",
      "updatePromotionRule",
      "updateRecoveryDrill",
    ].sort();
    expect(actualKeys).toEqual(expectedKeys);
  });

  it("5. admin.ts 런타임 export 키 전수 일치 확인 (M33e 분리 전/후 무결성)", async () => {
    const aMod = await import("./db/admin.js");
    const actualKeys = Object.keys(aMod).sort();
    const expectedKeys = [
      "addScheduledPublicationRun",
      "bumpSessionVersion",
      "countUserActivity",
      "createAuditLog",
      "createOperationNote",
      "createOperatorNotification",
      "createPublicationVersion",
      "createScheduledPublication",
      "getScheduledPublicationByTaskUid",
      "getSystemConfig",
      "getUserByOpenId",
      "listAllSystemConfigs",
      "listAssignees",
      "listAuditLogs",
      "listOperationNotes",
      "listOperatorNotifications",
      "listPublicSystemConfigs",
      "listPublicationVersions",
      "listScheduledPublicationRuns",
      "listScheduledPublications",
      "listUsers",
      "markOperatorNotificationRead",
      "mergeDuplicateUsers",
      "purgeUser",
      "setSystemConfig",
      "updatePublicationVersionStatus",
      "updateScheduledPublicationRun",
      "updateScheduledPublicationStatus",
      "updateUserRole",
      "upsertUser",
    ].sort();
    expect(actualKeys).toEqual(expectedKeys);
  });
});
