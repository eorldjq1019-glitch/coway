import { describe, it, expect, vi, beforeEach } from "vitest";
vi.mock("./db/featureFlags.js", async (orig) => { const m = await orig<typeof import("./db/featureFlags.js")>(); return { ...m, listFeatureFlagsWithState: async () => ({ flags: m.DEFAULT_FLAGS, state: "fresh" as const }) }; });
import { defaultGrants, normalizeGrants, type MenuId } from "../shared/roleMenuPerms.js";
import { enforceRole } from "./_core/menuGate.js";
import { appRouter } from "./routers.js";

const h = vi.hoisted(() => ({ grants: null as unknown, degraded: false }));
vi.mock("./db/roleMenuPerms.js", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  getRoleMenuGrants: async () => ({ grants: h.grants, version: 0, degraded: h.degraded }),
}));

const fx = vi.hoisted(() => {
  const d = {
    analyticsCalled: false,
    advancedAnalyticsCalled: false,
    updateMessageJobCalled: false,
    promoCreateCalled: false,
    promoListCalled: false,
    promoCountsCalled: false,
    leadsBranchScope: null as any,
    referralCodesBranchScope: null as any,
  };
  return { d };
});

vi.mock("./db.js", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  getPartnerAnalytics: async () => { fx.d.analyticsCalled = true; return { visits: 0, submitted: 0, referralLeads: [] }; },
  getPartnerAdvancedAnalytics: async () => { fx.d.advancedAnalyticsCalled = true; return { campaigns: [], funnels: [] }; },
  listOperationsLeads: async (_limit: any, branchIds: any) => {
    fx.d.leadsBranchScope = branchIds;
    return [];
  },
  listReferralCodes: async (branchIds: any) => {
    fx.d.referralCodesBranchScope = branchIds;
    return [];
  },
  updateMessageJobStatus: async () => { fx.d.updateMessageJobCalled = true; return { id: "job-1", status: "ready" }; },
}));

vi.mock("./db/auditLogs.js", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  createAuditLog: async () => {},
}));

vi.mock("./db/promoLinks.js", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  createPromoLink: async () => { fx.d.promoCreateCalled = true; return { id: "p1", code: "promo1" }; },
  listPromoLinks: async () => { fx.d.promoListCalled = true; return []; },
}));

vi.mock("./db/promoLinkCounts.js", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  getPromoLinkCounts: async () => { fx.d.promoCountsCalled = true; return {}; },
}));

function grantsWith(on: Array<[MenuId, "agent" | "manager" | "branch_manager"]>, base = normalizeGrants(null)) {
  const next = structuredClone(base);
  for (const [m, r] of on) next[m][r] = true;
  return next;
}

const EXPANDED_RP4 = [
  "partnerAdmin.campaigns",
  "partnerAdmin.content",
  "partnerAdmin.setCampaignEnabled",
  "partnerAdmin.upsertCampaign",
  "partnerAdmin.upsertContent",
  "partnerAdmin.notifications",
  "partnerAdmin.readNotification",
  "partnerCampaign.leaderboard",
];

const REWARD_HELD_BACK = [
  "reward.approve",
  "reward.reject",
  "rewardSettlement.cancelConfirmed",
  "reward.listPending",
  "partnerSettlement.listForMonth",
  "partnerSettlement.commissionTable",
  "rewardSettlement.monthSummary",
];

describe("rp4.menuExpand (PL-RP4 1. 메뉴 확장 및 가드 검증)", () => {
  beforeEach(() => {
    h.grants = defaultGrants();
    h.degraded = false;
    fx.d.analyticsCalled = false;
    fx.d.advancedAnalyticsCalled = false;
    fx.d.updateMessageJobCalled = false;
    fx.d.promoCreateCalled = false;
    fx.d.promoListCalled = false;
    fx.d.promoCountsCalled = false;
    fx.d.leadsBranchScope = null;
    fx.d.referralCodesBranchScope = null;
  });

  it("1. enforceRole: agent + partnerHub 켬 -> 8개 통과, 끔(기본값) -> 8개 거부", async () => {
    const onGrants = grantsWith([["partnerHub", "agent"]]);
    h.grants = onGrants;
    for (const path of EXPANDED_RP4) {
      await expect(enforceRole(path, "agent", ["manager", "branch_manager", "president", "super_admin"], "B")).resolves.toBeUndefined();
    }

    h.grants = defaultGrants();
    for (const path of EXPANDED_RP4) {
      await expect(enforceRole(path, "agent", ["manager", "branch_manager", "president", "super_admin"], "B")).rejects.toMatchObject({ code: "FORBIDDEN", message: "B" });
    }
  });

  it("2. enforceRole: agent + partnerHub 켬 -> templates, upsertTemplate 거부(팀장 이상 유지)", async () => {
    h.grants = grantsWith([["partnerHub", "agent"]]);
    await expect(enforceRole("partnerAdmin.templates", "agent", ["manager", "branch_manager", "president", "super_admin"], "B")).rejects.toMatchObject({ code: "FORBIDDEN", message: "B" });
    await expect(enforceRole("partnerAdmin.upsertTemplate", "agent", ["manager", "branch_manager", "president", "super_admin"], "B")).rejects.toMatchObject({ code: "FORBIDDEN", message: "B" });
  });

  it("3. enforceRole: agent + insights 켬 -> opsDashboard.summary 통과 / 끔 -> 거부", async () => {
    h.grants = grantsWith([["insights", "agent"]]);
    await expect(enforceRole("opsDashboard.summary", "agent", ["manager", "branch_manager", "president", "super_admin"], "B")).resolves.toBeUndefined();

    h.grants = defaultGrants();
    await expect(enforceRole("opsDashboard.summary", "agent", ["manager", "branch_manager", "president", "super_admin"], "B")).rejects.toMatchObject({ code: "FORBIDDEN", message: "B" });
  });

  it("4. enforceRole: manager + partnerHub 끔 -> 8개 거부(RESTRICT), manager 기본값 -> 통과", async () => {
    const offGrants = defaultGrants();
    offGrants.partnerHub.manager = false;
    h.grants = offGrants;
    for (const path of EXPANDED_RP4) {
      await expect(enforceRole(path, "manager", ["manager", "branch_manager", "president", "super_admin"], "B")).rejects.toMatchObject({ code: "FORBIDDEN" });
    }

    h.grants = defaultGrants();
    for (const path of EXPANDED_RP4) {
      await expect(enforceRole(path, "manager", ["manager", "branch_manager", "president", "super_admin"], "B")).resolves.toBeUndefined();
    }
  });

  it("5. enforceRole: agent + partnerReferrals 켬 -> 정산/보상 7개 전부 거부 (HELD_BACK)", async () => {
    h.grants = grantsWith([["partnerReferrals", "agent"]]);
    for (const path of REWARD_HELD_BACK) {
      await expect(enforceRole(path, "agent", ["manager", "branch_manager", "president", "super_admin"], "B")).rejects.toMatchObject({ code: "FORBIDDEN", message: "B" });
    }
  });

  it("6. partnerAdmin.updateMessageJob 은 두 지도 어디에도 없다", async () => {
    const { MENU_EXPAND_PROCEDURES, MENU_RESTRICT_PROCEDURES } = await import("../shared/menuProcedureMap.js");
    expect((MENU_EXPAND_PROCEDURES as any)["partnerAdmin.updateMessageJob"]).toBeUndefined();
    expect((MENU_RESTRICT_PROCEDURES as any)["partnerAdmin.updateMessageJob"]).toBeUndefined();
  });

  it("7. 라우터 호출: agent(A) + partnerHub 켬 -> analytics, advancedAnalytics 허용 / partnerHub 끔 -> FORBIDDEN", async () => {
    h.grants = grantsWith([["partnerHub", "agent"]]);
    const agentCaller = appRouter.createCaller({ user: { id: "u-ag", openId: "op-ag", role: "agent", branchId: "A" }, req: { headers: {} }, res: {} } as any);
    await expect(agentCaller.partnerAdmin.analytics({ days: 30 })).resolves.not.toThrow();
    await expect(agentCaller.partnerAdmin.advancedAnalytics()).resolves.not.toThrow();
    expect(fx.d.analyticsCalled).toBe(true);
    expect(fx.d.advancedAnalyticsCalled).toBe(true);

    h.grants = defaultGrants();
    await expect(agentCaller.partnerAdmin.analytics({ days: 30 })).rejects.toThrow();
    await expect(agentCaller.partnerAdmin.advancedAnalytics()).rejects.toThrow();
  });

  it("8. 라우터 호출: updateMessageJob 은 manager 에게 FORBIDDEN·호출 0회, president 에게는 1회", async () => {
    const managerCaller = appRouter.createCaller({ user: { id: "u-mg", openId: "op-mg", role: "manager", branchId: "A" }, req: { headers: {} }, res: {} } as any);
    const presidentCaller = appRouter.createCaller({ user: { id: "u-pr", openId: "op-pr", role: "president" }, req: { headers: {} }, res: {} } as any);

    await expect(managerCaller.partnerAdmin.updateMessageJob({ id: "job-1", status: "ready" })).rejects.toThrow();
    expect(fx.d.updateMessageJobCalled).toBe(false);

    await expect(presidentCaller.partnerAdmin.updateMessageJob({ id: "job-1", status: "ready" })).resolves.not.toThrow();
    expect(fx.d.updateMessageJobCalled).toBe(true);
  });

  it("9. 라우터 호출: agent(A) + partnerHub 켬 -> promoLink.create, list, counts 허용 / 끔 -> FORBIDDEN / 지점 없음 -> create FORBIDDEN('소속 지점이 없습니다.')", async () => {
    h.grants = grantsWith([["partnerHub", "agent"]]);
    const agentCaller = appRouter.createCaller({ user: { id: "u-ag", openId: "op-ag", role: "agent", branchId: "A" }, req: { headers: {} }, res: {} } as any);
    await expect(agentCaller.promoLink.create({ name: "T", slug: "s-1" })).resolves.not.toThrow();
    await expect(agentCaller.promoLink.list()).resolves.not.toThrow();
    await expect(agentCaller.promoLink.counts({ slugs: ["s-1"] })).resolves.not.toThrow();
    expect(fx.d.promoCreateCalled).toBe(true);
    expect(fx.d.promoListCalled).toBe(true);
    expect(fx.d.promoCountsCalled).toBe(true);

    // partnerHub 끔 -> FORBIDDEN, 쓰기 0회
    fx.d.promoCreateCalled = false;
    h.grants = defaultGrants();
    await expect(agentCaller.promoLink.create({ name: "T2", slug: "s-2" })).rejects.toThrow();
    expect(fx.d.promoCreateCalled).toBe(false);

    // agent 지점 없음 + partnerHub 켬 -> create FORBIDDEN("소속 지점이 없습니다."), 쓰기 0회
    h.grants = grantsWith([["partnerHub", "agent"]]);
    const noBranchAgentCaller = appRouter.createCaller({ user: { id: "u-ag-nobranch", openId: "op-ag", role: "agent", branchId: "" }, req: { headers: {} }, res: {} } as any);
    await expect(noBranchAgentCaller.promoLink.create({ name: "T3", slug: "s-3" })).rejects.toThrow("소속 지점이 없습니다.");
    expect(fx.d.promoCreateCalled).toBe(false);
  });

  it("10. 라우터 호출: agent(A) + partnerHub 켬 -> partnerAdmin.leads, referralCodes 허용 및 db에 지점 ['A'] 전달 / 끔 -> FORBIDDEN, db 호출 0회", async () => {
    h.grants = grantsWith([["partnerHub", "agent"]]);
    const agentCaller = appRouter.createCaller({ user: { id: "u-ag", openId: "op-ag", role: "agent", branchId: "A" }, req: { headers: {} }, res: {} } as any);

    await expect(agentCaller.partnerAdmin.leads({ page: 1, limit: 10 })).resolves.not.toThrow();
    await expect(agentCaller.partnerAdmin.referralCodes()).resolves.not.toThrow();
    expect(fx.d.leadsBranchScope).toEqual(["A"]);
    expect(fx.d.referralCodesBranchScope).toEqual(["A"]);

    // partnerHub 끔 -> FORBIDDEN, db 호출 0회 (null 초기화)
    fx.d.leadsBranchScope = null;
    fx.d.referralCodesBranchScope = null;
    h.grants = defaultGrants();

    await expect(agentCaller.partnerAdmin.leads({ page: 1, limit: 10 })).rejects.toThrow();
    await expect(agentCaller.partnerAdmin.referralCodes()).rejects.toThrow();
    expect(fx.d.leadsBranchScope).toBeNull();
    expect(fx.d.referralCodesBranchScope).toBeNull();
  });
});
