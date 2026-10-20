import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { checkBranchScope, checkBranchScopeGate, ALLOWED_UNSCOPED } from "./check-branch-scope.mjs";

describe("check-branch-scope 게이트 검증 테스트", () => {
  it("현재 저장소의 실제 라우터들을 검사하면 위반 0건으로 통과한다", () => {
    const violations = checkBranchScope();
    expect(violations).toEqual([]);
  });

  it("지점 스코프가 없고 ALLOWED_UNSCOPED에도 없는 임의의 프로시저는 위반으로 검출된다", () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "branch-gate-test-"));
    const routersDir = path.join(tempDir, "server", "routers");
    fs.mkdirSync(routersDir, { recursive: true });

    const badRouterCode = `
import { router, firebaseAgentProcedure } from "../_core/trpc.js";
export const testBadRouter = router({
  unscopedLeads: firebaseAgentProcedure.query(async () => {
    return [];
  }),
});
`;
    fs.writeFileSync(path.join(routersDir, "testBad.ts"), badRouterCode, "utf-8");

    const violations = checkBranchScope(tempDir);
    expect(violations.length).toBe(1);
    expect(violations[0]).toContain("[UNSCOPED_PROCEDURE]");
    expect(violations[0]).toContain("testBad.unscopedLeads");

    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("branchScopedProcedure 또는 ALLOWED_UNSCOPED에 등록된 프로시저는 통과한다", () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "branch-gate-pass-"));
    const routersDir = path.join(tempDir, "server", "routers");
    fs.mkdirSync(routersDir, { recursive: true });

    const goodRouterCode = `
import { router, branchScopedProcedure, firebaseAgentProcedure } from "../_core/trpc.js";
export const testGoodRouter = router({
  scopedLeads: branchScopedProcedure.query(async ({ ctx }) => {
    return ctx.branchScope;
  }),
  allowedUnscoped: firebaseAgentProcedure.query(async () => {
    return [];
  }),
});
`;
    fs.writeFileSync(path.join(routersDir, "testGood.ts"), goodRouterCode, "utf-8");

    // 임시로 ALLOWED_UNSCOPED에 등록
    ALLOWED_UNSCOPED["testGood.allowedUnscoped"] = "테스트용 명시적 허용";

    const violations = checkBranchScope(tempDir);
    expect(violations).toEqual([]);

    delete ALLOWED_UNSCOPED["testGood.allowedUnscoped"];
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("checkBranchScopeGate 함수가 올바른 게이트 상태 객체를 반환한다", async () => {
    const gateResult = await checkBranchScopeGate();
    expect(gateResult.name).toBe("지점 격리 스코프 검증 (check-branch-scope)");
    expect(gateResult.pass).toBe(true);
    expect(gateResult.error).toBeUndefined();
  });

  it("SEC1: partnerAdmin.analytics와 advancedAnalytics는 허용 목록에서 제외되어 지점 스코프가 강제된다", () => {
    expect(ALLOWED_UNSCOPED["partnerAdmin.analytics"]).toBeUndefined();
    expect(ALLOWED_UNSCOPED["partnerAdmin.advancedAnalytics"]).toBeUndefined();
  });

  it("SEC2: 12개 지점 간 누수 프로시저가 ALLOWED_UNSCOPED에서 모두 제거되었다", () => {
    const leaks = [
      "adminOps.operationNotes",
      "partnerAdmin.staffUsers",
      "partnerAdmin.referralCodes",
      "partnerAdmin.messageQueue",
      "partnerAdmin.settlementSummary",
      "partnerSettlement.listDisputes",
      "partnerCampaign.leaderboard",
      "partnerSettlement.listHq",
      "rewardSettlement.listAdjustments",
      "pricingRules.specialCodeStats",
      "adminOps.conversionFunnel",
      "analytics.summary",
    ];
    for (const leak of leaks) {
      expect(ALLOWED_UNSCOPED[leak]).toBeUndefined();
    }
  });

  it("SEC2: 21개 낡은 예외(D)가 ALLOWED_UNSCOPED에서 모두 제거되었다", () => {
    const legacyD = [
      "systemConfig.getScaleThresholds", "systemConfig.get",
      "adminOps.consultationActivities", "adminOps.customerNotificationJobs",
      "adminOps.installationAssessments", "adminOps.consultationQuotes",
      "adminOps.privacyRequests", "adminOps.compatibilityRules",
      "adminOps.conversionExperiments", "adminOps.qualityReviews",
      "adminOps.businessAccounts", "adminOps.contractHandoffs",
      "adminOps.integrationSyncJobs", "adminOps.operationalIncidents",
      "adminOps.recoveryDrills", "adminOps.sceneOrders",
      "adminOps.scheduledRuns", "adminOps.tagUsage",
      "adminOps.publicationVersions", "adminOps.notifications",
      "misc.markerStats",
    ];
    for (const key of legacyD) {
      expect(ALLOWED_UNSCOPED[key]).toBeUndefined();
    }
  });

  it("SEC2: 존재하지 않는 프로시저 키가 ALLOWED_UNSCOPED에 추가되면 STALE_UNSCOPED_KEY 위반을 검출한다", () => {
    const fakeKey = "nonExistentRouter.fakeProcedure";
    ALLOWED_UNSCOPED[fakeKey] = "존재하지 않는 가짜 예외";
    try {
      const violations = checkBranchScope();
      expect(violations.some((v) => v.includes("[STALE_UNSCOPED_KEY]") && v.includes(fakeKey))).toBe(true);
    } finally {
      delete ALLOWED_UNSCOPED[fakeKey];
    }
  });
});
