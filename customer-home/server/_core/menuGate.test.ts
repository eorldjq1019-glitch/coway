import { describe, it, expect, vi, beforeEach } from "vitest";
vi.mock("../db/featureFlags.js", async (orig) => { const m = await orig<typeof import("../db/featureFlags.js")>(); return { ...m, listFeatureFlagsWithState: async () => ({ flags: m.DEFAULT_FLAGS, state: "fresh" as const }) }; });
import { canAccessMenu, type MenuId, normalizeGrants, defaultGrants } from "../../shared/roleMenuPerms.js";
import { MENU_EXPAND_PROCEDURES, MENU_RESTRICT_PROCEDURES } from "../../shared/menuProcedureMap.js";
import { enforceRole, MENU_OFF_ERR_MSG, MENU_DEGRADED_ERR_MSG } from "./menuGate.js";

const h = vi.hoisted(() => ({ grants: null as unknown, degraded: false, reads: 0 }));
vi.mock("../db/roleMenuPerms.js", () => ({
  getRoleMenuGrants: async () => {
    h.reads += 1;
    return { grants: h.grants, version: h.degraded ? null : 0, degraded: h.degraded };
  },
}));

const AGENT = ["agent", "manager", "branch_manager", "president", "super_admin"] as const;
const MGR = ["manager", "branch_manager", "president", "super_admin"] as const;
const PRES = ["president", "super_admin"] as const;

function grantsWith(on: Array<[MenuId, "agent" | "manager" | "branch_manager"]>, base = normalizeGrants(null)) {
  const next = structuredClone(base);
  for (const [m, r] of on) next[m][r] = true;
  return next;
}

const REP_PATHS: Array<[MenuId, string, number, "RESTRICT" | "EXPAND"]> = [
  ["dashboard", "attendance.listAgentsWithStatus", 1, "RESTRICT"],
  ["inbox", "leadInbox.processCancel", 1, "RESTRICT"],
  ["customers", "leadSearch.listFilters", 1, "RESTRICT"],
  ["insights", "opsDashboard.summary", 2, "EXPAND"],
  ["storeSite", "storeAdmin.bannerList", 2, "EXPAND"],
  ["products", "products.upsert", 2, "EXPAND"],
  ["growth", "growthRules.updatePromotionRule", 2, "EXPAND"],
  ["partnerLeads", "partnerAdmin.leadDetail", 1, "RESTRICT"],
  ["partnerReferrals", "rewardSettlement.partnerHistory", 2, "EXPAND"],
  ["partnerHub", "partnerAdmin.content", 2, "EXPAND"],
];

describe("server/_core/menuGate (PL-RP2-2)", () => {
  beforeEach(() => {
    h.grants = normalizeGrants(null);
    h.degraded = false;
    h.reads = 0;
  });

  it("1. 10개 대표 경로 × 현장 3직급 판정 검증", async () => {
    const roles: Array<"agent" | "manager" | "branch_manager"> = ["agent", "manager", "branch_manager"];
    const rank: Record<string, number> = { agent: 1, manager: 2, branch_manager: 3 };

    for (const [menu, path, lvl, mode] of REP_PATHS) {
      if (mode === "EXPAND") {
        expect(MENU_EXPAND_PROCEDURES[path]).toEqual([menu]);
        expect(MENU_RESTRICT_PROCEDURES[path]).toBeUndefined();
      } else {
        expect(MENU_RESTRICT_PROCEDURES[path]).toEqual([menu]);
        expect(MENU_EXPAND_PROCEDURES[path]).toBeUndefined();
      }
      const allowed = lvl === 1 ? AGENT : MGR;
      for (const r of roles) {
        h.grants = grantsWith([[menu, r]]);
        if (mode === "EXPAND") {
          await expect(enforceRole(path, r, allowed, "B")).resolves.toBeUndefined();
        } else {
          if (rank[r] >= lvl) {
            await expect(enforceRole(path, r, allowed, "B")).resolves.toBeUndefined();
          } else {
            await expect(enforceRole(path, r, allowed, "B")).rejects.toMatchObject({ code: "FORBIDDEN", message: "B" });
          }
        }

        h.grants = normalizeGrants(null);
        if (rank[r] >= lvl) {
          await expect(enforceRole(path, r, allowed, "B")).rejects.toMatchObject({ code: "FORBIDDEN", message: MENU_OFF_ERR_MSG });
        } else {
          await expect(enforceRole(path, r, allowed, "B")).rejects.toMatchObject({ code: "FORBIDDEN", message: "B" });
        }
      }
    }
  });

  it("2. 대표·super_admin: 전부 꺼진 권한표로도 통과 및 reads 0", async () => {
    h.grants = normalizeGrants(null);
    await expect(enforceRole("leadInbox.list", "president", AGENT, "B")).resolves.toBeUndefined();
    await expect(enforceRole("products.upsert", "super_admin", MGR, "B")).resolves.toBeUndefined();
    expect(h.reads).toBe(0);
  });

  it("3. pending + leadInbox.list(AGENT, 문구 '승인 대기 중입니다.') reject, reads 0", async () => {
    await expect(enforceRole("leadInbox.list", "pending", AGENT, "승인 대기 중입니다.")).rejects.toMatchObject({ code: "FORBIDDEN", message: "승인 대기 중입니다." });
    expect(h.reads).toBe(0);
  });

  it("4. 지도 밖 products.reorder(MGR): manager는 전부 꺼져도 resolve, agent는 'B', reads 0", async () => {
    h.grants = normalizeGrants(null);
    await expect(enforceRole("products.reorder", "manager", MGR, "B")).resolves.toBeUndefined();
    await expect(enforceRole("products.reorder", "agent", MGR, "B")).rejects.toMatchObject({ code: "FORBIDDEN", message: "B" });
    expect(h.reads).toBe(0);
  });

  it("5. 대표 전용: 8메뉴 true 객체 넣어도 manager auditLogs.list(PRES) 'B', reads 0", async () => {
    const allTrue = {} as any;
    for (const m of ["overview", "branches", "approvals", "system", "pricingRules", "legal", "marketingConsents", "auditLogs"]) {
      allTrue[m] = { agent: true, manager: true, branch_manager: true };
    }
    h.grants = allTrue;
    await expect(enforceRole("auditLogs.list", "manager", PRES, "B")).rejects.toMatchObject({ code: "FORBIDDEN", message: "B" });
    await expect(enforceRole("systemConfigs.list", "branch_manager", PRES, "B")).rejects.toMatchObject({ code: "FORBIDDEN", message: "B" });
    expect(h.reads).toBe(0);
  });

  it("6. reward.approve(MGR, RESTRICT 4메뉴, EXPAND 없음) 판정", async () => {
    expect(MENU_RESTRICT_PROCEDURES["reward.approve"]).toEqual(["dashboard", "inbox", "customers", "partnerReferrals"]);
    expect(MENU_EXPAND_PROCEDURES["reward.approve"]).toBeUndefined();
    h.grants = grantsWith([["partnerReferrals", "agent"]]);
    await expect(enforceRole("reward.approve", "agent", MGR, "B")).rejects.toMatchObject({ code: "FORBIDDEN", message: "B" });
    expect(h.reads).toBe(0);

    h.grants = grantsWith([["partnerReferrals", "manager"]]);
    await expect(enforceRole("reward.approve", "manager", MGR, "B")).resolves.toBeUndefined();

    h.grants = grantsWith([["inbox", "manager"]]);
    await expect(enforceRole("reward.approve", "manager", MGR, "B")).resolves.toBeUndefined();

    h.grants = normalizeGrants(null);
    await expect(enforceRole("reward.approve", "manager", MGR, "B")).rejects.toMatchObject({ code: "FORBIDDEN", message: MENU_OFF_ERR_MSG });
  });

  it("7. RESTRICT 팀장 등급 storeAdmin.bannerDelete(MGR)", async () => {
    h.grants = normalizeGrants(null);
    await expect(enforceRole("storeAdmin.bannerDelete", "manager", MGR, "B")).rejects.toMatchObject({ code: "FORBIDDEN", message: MENU_OFF_ERR_MSG });

    h.grants = grantsWith([["storeSite", "manager"]]);
    await expect(enforceRole("storeAdmin.bannerDelete", "manager", MGR, "B")).resolves.toBeUndefined();

    h.grants = grantsWith([["storeSite", "agent"]]);
    h.reads = 0;
    await expect(enforceRole("storeAdmin.bannerDelete", "agent", MGR, "B")).rejects.toMatchObject({ code: "FORBIDDEN", message: "B" });
    expect(h.reads).toBe(0);
  });

  it("8. degraded(degraded=true, 전부 false) 처리", async () => {
    h.degraded = true;
    h.grants = normalizeGrants(null);

    await expect(enforceRole("leadInbox.list", "agent", AGENT, "B")).rejects.toMatchObject({ code: "FORBIDDEN", message: MENU_DEGRADED_ERR_MSG });
    h.reads = 0;
    await expect(enforceRole("products.upsert", "agent", MGR, "B")).rejects.toMatchObject({ code: "FORBIDDEN", message: "B" });
    expect(h.reads).toBe(1);

    await expect(enforceRole("products.upsert", "manager", MGR, "B")).rejects.toMatchObject({ code: "FORBIDDEN", message: MENU_DEGRADED_ERR_MSG });

    h.reads = 0;
    await expect(enforceRole("products.upsert", "president", MGR, "B")).resolves.toBeUndefined();
    expect(h.reads).toBe(0);
  });

  it("9. 기본 권한표(defaultGrants()) 기준", async () => {
    h.grants = defaultGrants();
    await expect(enforceRole("partnerAdmin.referralPerformance", "agent", AGENT, "B")).rejects.toMatchObject({ code: "FORBIDDEN", message: MENU_OFF_ERR_MSG });
    await expect(enforceRole("partnerAdmin.referralPerformance", "manager", AGENT, "B")).resolves.toBeUndefined();

    await expect(enforceRole("promoLink.create", "agent", AGENT, "B")).rejects.toMatchObject({ code: "FORBIDDEN", message: MENU_OFF_ERR_MSG });
    await expect(enforceRole("leadInbox.list", "agent", AGENT, "B")).resolves.toBeUndefined();

    await expect(enforceRole("products.upsert", "agent", MGR, "B")).rejects.toMatchObject({ code: "FORBIDDEN", message: "B" });

    h.grants = grantsWith([["products", "agent"]], defaultGrants());
    await expect(enforceRole("products.upsert", "agent", MGR, "B")).resolves.toBeUndefined();
  });
});
