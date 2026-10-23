import { describe, it, expect, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const h = vi.hoisted(() => ({ grants: null as unknown }));
vi.mock("../db/roleMenuPerms.js", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  getRoleMenuGrants: async () => ({ grants: h.grants, version: 0, degraded: false }),
}));

import { appRouter } from "../routers.js";
import * as T from "./trpc.js";
import { MENU_EXPAND_PROCEDURES, MENU_RESTRICT_PROCEDURES } from "../../shared/menuProcedureMap.js";
import {
  MENU_IDS,
  MENU_DEFAULT_MIN_ROLE,
  PRESIDENT_ONLY_MENUS,
  defaultGrants,
} from "../../shared/roleMenuPerms.js";
import { ROLE_RANK } from "../../shared/roles.js";
import { enforceRole } from "./menuGate.js";

const BUILDERS: Array<[unknown, number]> = [
  [T.branchScopedProcedure, 1], [T.agentProcedure, 1], [T.managerProcedure, 2], [T.branchManagerProcedure, 3], [T.presidentProcedure, 4],
];
function levelOf(p: string): number | null {
  const mws: unknown[] = (appRouter as any)._def.procedures[p]?._def?.middlewares ?? [];
  for (const [b, lv] of BUILDERS) {
    const bm: unknown[] = (b as any)._def.middlewares;
    if (mws.length >= bm.length && bm.every((m, i) => mws[i] === m)) return lv;
  }
  return null;
}
const ALLOWED_BY_LEVEL: Record<number, readonly string[]> = {
  1: ["agent", "manager", "branch_manager", "president", "super_admin"], 2: ["manager", "branch_manager", "president", "super_admin"],
  3: ["branch_manager", "president", "super_admin"], 4: ["president", "super_admin"],
};

const SHELL = ["admin.me", "auth.me", "attendance.todayStatus", "attendance.setWorkStatus", "admin.mySessions", "admin.revokeSession", "leadInbox.notifications", "leadInbox.readNotification", "leadInbox.readAllNotifications", "admin.setOnboardingDone", "adminOps.organizationUnits"];
const NEVER_EXPAND = ["admin.purgeLeadPii", "admin.purgeUser", "admin.previewPurgeUser", "admin.mergeDuplicateUsers", "admin.setUserRole", "admin.updateUserRole", "admin.approveUser", "admin.setAssignPause", "admin.setUserBranch", "admin.forceLogout", "adminOps.deleteOperationNote", "adminOps.deleteOrganizationUnit", "auditLogs.logViewerExport", "consultationsExport.exportCsv", "growthRules.deleteCompatibilityRule", "growthRules.deletePromotionRule", "hqReportExport.create", "marketingConsents.exportCsv", "partnerAdmin.deleteCareerCard", "partnerAdmin.deleteHeroSlide", "partnerAdmin.exportSettlementCsv", "partnerAdmin.revealBankAccount", "partnerWithdraw.withdraw", "pricingRules.exportPriceTables", "pricingRules.importPriceTables", "pricingRules.specialCodes.delete", "products.delete", "settlementExport.exportRange", "storeAdmin.bannerDelete", "storeAdmin.categoryDelete", "storeAdmin.reviewDelete", "sceneAnchors.deleteCategory", "roleMenuPerms.get", "roleMenuPerms.save"];
const HELD_BACK = ["partnerAdmin.notifications", "partnerAdmin.readNotification", "partnerAdmin.updateMessageJob", "opsDashboard.summary", "partnerAdmin.campaigns", "partnerAdmin.content", "partnerAdmin.setCampaignEnabled", "partnerAdmin.templates", "partnerAdmin.upsertCampaign", "partnerAdmin.upsertContent", "partnerAdmin.upsertTemplate", "partnerCampaign.leaderboard", "partnerSettlement.commissionTable", "partnerSettlement.listForMonth", "reward.approve", "reward.listPending", "reward.reject", "rewardSettlement.cancelConfirmed", "rewardSettlement.monthSummary"];
const DEFAULT_CHANGE = ["partnerAdmin.referralCodes", "partnerAdmin.referralPerformance", "partnerAdmin.leads", "partnerAdmin.analytics", "partnerAdmin.advancedAnalytics", "promoLink.counts", "promoLink.create", "promoLink.list"];
const REVIEWED_UNMAPPED = ["admin.mySessions", "admin.revokeSession", "adminOps.organizationUnits", "adminOps.runDuePublications", "adminOps.tags", "attendance.setWorkStatus", "attendance.todayStatus", "leadInbox.notifications", "leadInbox.readAllNotifications", "leadInbox.readNotification"];

const CALL_RES = [
  /\b(?:trpc|trpcAny)\??\.([A-Za-z]+(?:\??\.[A-Za-z]+)+?)\??\.use(?:Query|Mutation|InfiniteQuery|SuspenseQuery)\b/g,
  /\butils\.([A-Za-z]+(?:\.[A-Za-z]+)+?)(?:\s+as\s+any\))?\??\.(?:fetch|prefetch|ensureData)\b/g,
];

describe("server/_core/menuProcedureMap (PL-RP2-1)", () => {
  it("1. EXPAND·RESTRICT 키와 부록 B 다섯 목록의 모든 경로가 appRouter._def.procedures 에 있다", () => {
    const procs = (appRouter as any)._def.procedures;
    const allPaths = [
      ...Object.keys(MENU_EXPAND_PROCEDURES),
      ...Object.keys(MENU_RESTRICT_PROCEDURES),
      ...SHELL,
      ...NEVER_EXPAND,
      ...HELD_BACK,
      ...DEFAULT_CHANGE,
      ...REVIEWED_UNMAPPED,
    ];
    const missing = allPaths.filter((p) => !procs[p]);
    expect(missing).toEqual([]);
  });

  it("2. 두 지도의 모든 값은 비어 있지 않은 배열, 원소는 MENU_IDS 안, 중복 없음, PRESIDENT_ONLY_MENUS 없음", () => {
    const maps = [MENU_EXPAND_PROCEDURES, MENU_RESTRICT_PROCEDURES];
    const invalid: string[] = [];
    for (const m of maps) {
      for (const [k, v] of Object.entries(m)) {
        if (!Array.isArray(v) || v.length === 0) invalid.push(`${k}:empty`);
        const set = new Set(v);
        if (set.size !== v.length) invalid.push(`${k}:duplicate`);
        for (const item of v) {
          if (!MENU_IDS.includes(item)) invalid.push(`${k}:unknownMenu:${item}`);
          if (PRESIDENT_ONLY_MENUS.includes(item)) invalid.push(`${k}:presidentOnly:${item}`);
        }
      }
    }
    expect(invalid).toEqual([]);
  });

  it("3. 모든 키의 levelOf !== null, EXPAND 는 2, RESTRICT 는 <= 2, 두 지도 겹침 없음", () => {
    const invalid: string[] = [];
    const expKeys = Object.keys(MENU_EXPAND_PROCEDURES);
    const resKeys = Object.keys(MENU_RESTRICT_PROCEDURES);
    const overlap = expKeys.filter((k) => resKeys.includes(k));
    expect(overlap).toEqual([]);

    for (const k of expKeys) {
      const lv = levelOf(k);
      if (lv !== 2) invalid.push(`EXPAND:${k}:${lv}`);
    }
    for (const k of resKeys) {
      const lv = levelOf(k);
      if (lv === null || lv > 2) invalid.push(`RESTRICT:${k}:${lv}`);
    }
    expect(invalid).toEqual([]);
  });

  it("4. EXPAND 의 모든 메뉴는 MENU_DEFAULT_MIN_ROLE[m] === 'manager'", () => {
    const invalid: string[] = [];
    for (const [k, v] of Object.entries(MENU_EXPAND_PROCEDURES)) {
      for (const m of v) {
        if (MENU_DEFAULT_MIN_ROLE[m] !== "manager") invalid.push(`${k}:${m}:${MENU_DEFAULT_MIN_ROLE[m]}`);
      }
    }
    expect(invalid).toEqual([]);
  });

  it("5. SHELL/NEVER_EXPAND/HELD_BACK/DEFAULT_CHANGE/roleMenuPerms 제외 규칙 검증", () => {
    const expKeys = new Set(Object.keys(MENU_EXPAND_PROCEDURES));
    const resKeys = new Set(Object.keys(MENU_RESTRICT_PROCEDURES));

    const shellOverlap = SHELL.filter((k) => expKeys.has(k) || resKeys.has(k));
    expect(shellOverlap).toEqual([]);

    const neverExpOverlap = NEVER_EXPAND.filter((k) => expKeys.has(k));
    expect(neverExpOverlap).toEqual([]);

    const heldBackInvalid = HELD_BACK.filter((k) => !resKeys.has(k) || expKeys.has(k));
    expect(heldBackInvalid).toEqual([]);

    const defaultChangeInvalid = DEFAULT_CHANGE.filter((k) => !resKeys.has(k));
    expect(defaultChangeInvalid).toEqual([]);

    expect(expKeys.has("roleMenuPerms.get") || resKeys.has("roleMenuPerms.get")).toBe(false);
    expect(expKeys.has("roleMenuPerms.save") || resKeys.has("roleMenuPerms.save")).toBe(false);
  });

  it("6. 드리프트: client/src 호출 경로가 지점/관리자 등급이면 지도시스템 안에 존재", () => {
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = path.dirname(__filename);
    const clientDir = path.resolve(__dirname, "../../client/src");
    const procs = (appRouter as any)._def.procedures;
    const mapped = new Set([
      ...Object.keys(MENU_EXPAND_PROCEDURES),
      ...Object.keys(MENU_RESTRICT_PROCEDURES),
      ...REVIEWED_UNMAPPED,
    ]);

    const overlapReviewed = Object.keys(MENU_EXPAND_PROCEDURES)
      .concat(Object.keys(MENU_RESTRICT_PROCEDURES))
      .filter((k) => REVIEWED_UNMAPPED.includes(k));
    expect(overlapReviewed).toEqual([]);

    const unmapped: string[] = [];
    function scan(dir: string) {
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, ent.name);
        if (ent.isDirectory()) {
          scan(full);
        } else if (ent.isFile() && (ent.name.endsWith(".ts") || ent.name.endsWith(".tsx")) && !ent.name.includes(".test.")) {
          const content = fs.readFileSync(full, "utf8");
          for (const re of CALL_RES) {
            re.lastIndex = 0;
            let m: RegExpExecArray | null;
            while ((m = re.exec(content)) !== null) {
              const p = m[1].replace(/\?/g, "");
              if (procs[p]) {
                const lv = levelOf(p);
                if (lv === 1 || lv === 2 || lv === 3) {
                  if (!mapped.has(p)) unmapped.push(p);
                }
              }
            }
          }
        }
      }
    }
    scan(clientDir);
    expect(Array.from(new Set(unmapped))).toEqual([]);
  });

  it("7. 기본동등 검증", async () => {
    h.grants = defaultGrants();
    const allKeys = [...Object.keys(MENU_EXPAND_PROCEDURES), ...Object.keys(MENU_RESTRICT_PROCEDURES)];
    const roles: Array<"agent" | "manager" | "branch_manager"> = ["agent", "manager", "branch_manager"];
    const diffs: string[] = [];

    for (const key of allKeys) {
      const lv = levelOf(key)!;
      for (const role of roles) {
        const expected = ROLE_RANK[role] >= lv && !(role === "agent" && DEFAULT_CHANGE.includes(key));
        const ok = await enforceRole(key, role, ALLOWED_BY_LEVEL[lv], "B").then(() => true, () => false);
        if (ok !== expected) {
          diffs.push(`${key}:${role}`);
        }
      }
    }
    expect(diffs).toEqual([]);
  });
});
