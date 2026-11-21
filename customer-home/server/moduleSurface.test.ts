import { describe, it, expect, vi } from "vitest";
import * as db from "./db.js";
import type * as business from "./db/business.js";
import type * as admin from "./db/admin.js";

const mockStore = new Map<string, Map<string, any>>();
function getStore(name: string) {
  if (!mockStore.has(name)) mockStore.set(name, new Map());
  return mockStore.get(name)!;
}

vi.mock("./_core/firestore.js", () => {
  const makeQuery = (col: Map<string, any>, filters: Array<{ f: string; v: any }> = []) => ({
    where: (f: string, _op: string, v: any) => makeQuery(col, [...filters, { f, v }]),
    limit: () => makeQuery(col, filters),
    orderBy: () => makeQuery(col, filters),
    get: async () => {
      let docs = Array.from(col.entries()).map(([id, data]) => {
        const ref = { id, update: async (p: any) => col.set(id, { ...col.get(id), ...p }), delete: async () => col.delete(id) };
        return { id, ref, data: () => data };
      });
      for (const { f, v } of filters) docs = docs.filter((d) => (d.data() as any)[f] === v);
      return { empty: docs.length === 0, size: docs.length, docs };
    },
    doc: (id: string) => {
      const docRef = {
        id,
        ref: null as any,
        get: async () => ({ exists: col.has(id), id, ref: docRef, data: () => col.get(id) }),
        set: async (d: any) => col.set(id, d),
        create: async (d: any) => {
          if (col.has(id)) {
            const err: any = new Error(`Document already exists: ${id}`);
            err.code = 6;
            throw err;
          }
          col.set(id, d);
        },
        update: async (p: any) => col.set(id, { ...col.get(id), ...p }),
        delete: async () => col.delete(id),
      };
      docRef.ref = docRef;
      return docRef;
    },
  });
  return {
    firestore: {
      collection: (name: string) => makeQuery(getStore(name)),
      batch: () => {
        const ops: Array<() => Promise<void>> = [];
        return {
          update: (ref: any, p: any) => ops.push(() => ref.update(p)),
          set: (ref: any, d: any) => ops.push(() => ref.set(d)),
          delete: (ref: any) => ops.push(() => ref.delete()),
          commit: async () => { for (const op of ops) await op(); },
        };
      },
      runTransaction: async (fn: any) => {
        const tx = {
          get: async (target: any) => target.get(),
          set: (ref: any, d: any) => ref.set(d),
          create: (ref: any, d: any) => (ref.create ? ref.create(d) : ref.set(d)),
          update: (ref: any, p: any) => ref.update(p),
          delete: (ref: any) => ref.delete(),
        };
        return await fn(tx);
      },
    },
  };
});

describe("M32: db.ts 모듈 서피스 무결성 검증 (moduleSurface.test.ts)", () => {
  it("1. business 도메인 서피스 타입 바인딩 확인", () => {
    const dummyPlan: Partial<business.SharedRentalPlan> = { id: "plan-1", token: "tok-1", monthlyTotal: 18900 };
    expect(dummyPlan.id).toBe("plan-1");
    const dummyPromo: Partial<business.PromotionRule> = { id: "promo-1", name: "여름 프로모션", status: "active" };
    expect(dummyPromo.status).toBe("active");
  });

  it("2. admin 도메인 서피스 함수 및 WORM 감사로그 바인딩 확인", () => {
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
      "createBusinessAccount", "createContractHandoff", "createConversionExperiment", "createIntegrationSyncJob",
      "createOperationalIncident", "createOrganizationUnit", "createProductCompatibilityRule", "createPromotionRule",
      "createRecoveryDrill", "createSharedRentalPlan", "deleteOrganizationUnit", "getActiveSharedRentalPlan",
      "getOrganizationUnitFresh", "isSharePlanExpired", "listBusinessAccounts", "listContractHandoffs", "listConversionExperiments",
      "listIntegrationSyncJobs", "listOperationalIncidents", "listOrganizationUnits", "listProductCompatibilityRules",
      "listPromotionRules", "listRecoveryDrills", "updateContractHandoff", "updateConversionExperiment",
      "updateIntegrationSyncJob", "updateOperationalIncident", "updateOrganizationUnit", "updateProductCompatibilityRule",
      "updatePromotionRule", "updateRecoveryDrill",
    ].sort();
    expect(actualKeys).toEqual(expectedKeys);
  });

  it("5. admin.ts 런타임 export 키 전수 일치 확인 (M33e 분리 전/후 무결성)", async () => {
    const aMod = await import("./db/admin.js");
    const actualKeys = Object.keys(aMod).sort();
    const expectedKeys = [
      "addScheduledPublicationRun", "bumpSessionVersion", "clearCache", "countUserActivity", "createAuditLog", "createOperationNote",
      "createOperatorNotification", "createPublicationVersion", "createScheduledPublication", "deleteSystemConfig", "getScheduledPublicationByTaskUid",
      "getSystemConfig", "getUserByOpenId", "isServerSecretKey", "listAllSystemConfigs", "listAgentSafeSystemConfigs", "listAssignees", "listAuditLogs",
      "listOperatorNotifications", "listPublicSystemConfigs", "listPublicationVersions", "listScheduledPublicationRuns",
      "listScheduledPublications", "listUsers", "loadPublicSysconf", "markOperatorNotificationRead", "mergeDuplicateUsers", "purgeUser",
      "setSystemConfig", "updatePublicationVersionStatus", "updateScheduledPublicationRun", "updateScheduledPublicationStatus",
      "updateUserRole", "upsertUser",
    ].sort();
    expect(actualKeys).toEqual(expectedKeys);
  });

  it("6. 중복 코드로 지점 수정 시 '이미 사용 중인 고유 코드입니다.' 거부", async () => {
    const { updateOrganizationUnit } = await import("./db/business.org.js");
    const orgs = getStore("organizationUnits");
    orgs.set("branch-1", { id: "branch-1", name: "강남점", code: "GANGNAM" });
    orgs.set("branch-2", { id: "branch-2", name: "서초점", code: "SEOCHO" });

    await expect(updateOrganizationUnit("branch-2", { code: "GANGNAM" })).rejects.toThrow("이미 사용 중인 고유 코드입니다.");
  });

  it("7. 중복 코드로 추천인 코드 변경 시 '이미 사용 중인 추천인 코드입니다.' 거부", async () => {
    const { changeReferralCode } = await import("./db/partnerReferrals.js");
    const refs = getStore("referralCodes");
    refs.set("CWOLD1", { id: "CWOLD1", code: "CWOLD1" });
    refs.set("CWEXIST", { id: "CWEXIST", code: "CWEXIST" });

    await expect(changeReferralCode("CWOLD1", "CWEXIST")).rejects.toThrow(/이미 (사용 중인 추천인|쓰이는) 코드/);
  });

  it("8. 추천인 코드 변경 시 referralUsages가 함께 이전되고 건수를 반환", async () => {
    const { changeReferralCode } = await import("./db/partnerReferrals.js");
    const refs = getStore("referralCodes");
    const usages = getStore("referralUsages");
    refs.set("CWMIG1", { id: "CWMIG1", code: "CWMIG1" });
    usages.set("u-1", { id: "u-1", referralCode: "CWMIG1", customerName: "고객A" });
    usages.set("u-2", { id: "u-2", referralCode: "CWMIG1", customerName: "고객B" });
    usages.set("u-3", { id: "u-3", referralCode: "OTHER", customerName: "고객C" });

    const result = await changeReferralCode("CWMIG1", "CWNEW1");
    expect(result.success).toBe(true);
    expect(result.migratedUsagesCount).toBe(2);
    expect(usages.get("u-1")?.referralCode).toBe("CWNEW1");
    expect(usages.get("u-2")?.referralCode).toBe("CWNEW1");
    expect(usages.get("u-3")?.referralCode).toBe("OTHER");
  });
});
