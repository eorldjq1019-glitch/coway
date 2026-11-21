import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ROLE_RANK } from "../shared/roles.ts";
import { MENU_DEFAULT_MIN_ROLE } from "../shared/roleMenuPerms.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultBaseDir = path.resolve(__dirname, "..");
export { ROLE_RANK };

// Route -> Primary tRPC procedures defining access control
export const ROUTE_PROCEDURE_MAP = {
  "/admin": ["admin.me"], "/admin/overview": ["overview.summary"],
  "/admin/products": ["products.adminList"], "/admin/store-site": ["storeAdmin.categoryList"],
  "/admin/store-site/home-editor": ["homeLayout.editorState"], "/admin/assets": ["assets.list"],
  "/admin/audit": ["auditLogs.list"], "/admin/audit-logs": ["auditLogs.list"],
  "/admin/developer-console": ["developer.getSettings"], "/admin/developer/:section": ["developer.getSettings"],
  "/admin/tags": ["adminOps.tags"], "/admin/approvals": ["admin.setUserRole", "admin.updateUserRole", "admin.approveUser"],
  "/admin/staff-approvals": ["admin.listUsers"], "/admin/operations": ["adminOps.scheduledPublications"],
  "/admin/inbox": ["leadInbox.consultationRequestsSince"], "/admin/customers": ["crm.listConsultations"],
  "/admin/marketing-consents": ["marketingConsents.list"], "/admin/callcenter": ["callcenter.list"],
  "/admin/mbo": ["plannerMbo.myMbo"], "/admin/inventory": ["inventoryScm.listInventories", "inventoryScm.listDispatches"],
  "/admin/growth": ["growth.list"], "/admin/partner-leads": ["partnerAdmin.leadDetail"],
  "/admin/partner-referrals": ["partnerAdmin.referralPerformance"], "/admin/partner-hub": ["partnerAdmin.analytics"],
  "/admin/partner-dashboard": ["partnerAdmin.dashboardSummary"],
  "/admin/partner-content": ["partnerAdmin.templates"], "/admin/partner-frontend": ["partnerAdmin.settings"],
  "/admin/partner-campaigns": ["partnerCampaign.list", "partnerCampaign.conversions", "partnerCampaign.leaderboard"],
  "/admin/partner-messages": ["partnerAdmin.templates", "partnerAdmin.messageQueue"],
  "/admin/partner-analytics": ["partnerAdmin.analytics"],
  "/admin/partner-settings": ["partnerAdmin.settings", "partnerAdmin.updateSettings"],
  "/admin/insights": ["opsDashboard.summary"], "/admin/pricing-rules": ["pricingRules.list"],
  "/admin/legal": ["legal.list"], "/admin/system": ["systemConfigs.list"],
  "/admin/role-permissions": ["roleMenuPerms.get"],
};

export const PROCEDURE_ROLES = {
  "admin.me": "agent", "admin.listUsers": "manager", "admin.setUserRole": "president",
  "overview.summary": "president", "admin.updateUserRole": "president", "admin.approveUser": "president",
  "auditLogs.list": "president", "developer.getSettings": "super_admin", "callcenter.list": "super_admin",
  "partnerAdmin.settings": "president", "partnerAdmin.updateSettings": "president",
  "partnerAdmin.templates": "manager", "partnerAdmin.messageQueue": "manager",
  "partnerAdmin.analytics": "manager", "partnerAdmin.leadDetail": "agent", "partnerAdmin.dashboardSummary": "agent", "partnerAdmin.referralPerformance": "manager",
  "partnerCampaign.list": "manager", "partnerCampaign.conversions": "manager", "partnerCampaign.leaderboard": "manager",
  "inventoryScm.listInventories": "manager", "inventoryScm.listDispatches": "manager",
  "products.adminList": "manager", "showroomScenes.list": "manager", "storeAdmin.categoryList": "manager",
  "homeLayout.editorState": "president", "assets.list": "manager", "adminOps.tags": "manager",
  "adminOps.scheduledPublications": "president", "marketingConsents.list": "president",
  "opsDashboard.summary": "manager", "pricingRules.list": "president", "legal.list": "president",
  "systemConfigs.list": "president", "growth.list": "manager", "leadInbox.consultationRequestsSince": "agent",
  "crm.listConsultations": "agent", "plannerMbo.myMbo": "agent", "roleMenuPerms.get": "president",
};

export function extractAppRoutes(appTsxContent) {
  const routes = [];
  for (const line of appTsxContent.split("\n")) {
    let m = line.match(/path=\{adminPath\("([^"]+)"\)\}/) || line.match(/path=\{ADMIN_BASE \+ "([^"]+)"\}/);
    let p = m ? `/admin${m[1].startsWith("/") ? m[1] : `/${m[1]}`}` : null;
    if (!p && /path=\{ADMIN_BASE\}/.test(line)) p = "/admin";
    if (!p) {
      const leg = line.match(/<Route\s+path=\{?"(\/admin[^"'}]+)"\}?/);
      if (leg) p = leg[1];
    }
    if (!p) continue;
    const roleMatch = line.match(/minRole="([^"]+)"/);
    const menuMatch = line.match(/menuId="([^"]+)"/);
    let minRole = null;
    if (roleMatch && menuMatch) {
      const rMin = roleMatch[1];
      const rMenu = MENU_DEFAULT_MIN_ROLE[menuMatch[1]];
      minRole = (ROLE_RANK[rMin] ?? 0) >= (ROLE_RANK[rMenu] ?? 0) ? rMin : rMenu;
    } else if (menuMatch) {
      minRole = MENU_DEFAULT_MIN_ROLE[menuMatch[1]];
    } else if (roleMatch) {
      minRole = roleMatch[1];
    }
    if (minRole) routes.push({ path: p, minRole });
  }
  return routes;
}

export function extractNavRoutes(navAccordionContent) {
  const routes = [];
  for (const line of navAccordionContent.split("\n")) {
    const m = line.match(/href:\s*adminPath\("([^"]+)"\)/);
    let h = m ? `/admin${m[1].startsWith("/") ? m[1] : `/${m[1]}`}` : null;
    if (!h && /href:\s*ADMIN_BASE\b/.test(line)) h = "/admin";
    if (!h) {
      const leg = line.match(/href:\s*"(\/admin[^"]+)"/);
      if (leg) h = leg[1];
    }
    if (!h) continue;
    const role = line.match(/minRole:\s*"([^"]+)"/);
    if (role) routes.push({ href: h, minRole: role[1] });
  }
  return routes;
}

export function checkRbacParity(baseDir = defaultBaseDir, overrides = null) {
  const violations = [];
  let appRoutes, navRoutes;
  if (overrides) {
    appRoutes = overrides.appRoutes ?? [];
    navRoutes = overrides.navRoutes ?? [];
  } else {
    const appFile = path.join(baseDir, "client/src/AdminApp.tsx");
    const newNav = path.join(baseDir, "client/src/lib/adminNavGroups.ts");
    const oldNav = path.join(baseDir, "client/src/components/admin/AdminNavAccordion.tsx");
    const navFile = fs.existsSync(newNav) ? newNav : oldNav;
    if (!fs.existsSync(appFile) || !fs.existsSync(navFile)) {
      return [{ rule: "FILES_EXIST", error: "Required source files for RBAC check not found" }];
    }
    appRoutes = extractAppRoutes(fs.readFileSync(appFile, "utf-8"));
    navRoutes = extractNavRoutes(fs.readFileSync(navFile, "utf-8"));
  }
  if (appRoutes.length < 10 || navRoutes.length < 10) {
    violations.push(`[FAIL] 경로 추출 실패 — 가짜 통과 방지 (appRoutes: ${appRoutes.length}, navRoutes: ${navRoutes.length})`);
  }
  const navMap = new Map(navRoutes.map((n) => [n.href, n.minRole]));

  for (const r of appRoutes) {
    const navRole = navMap.get(r.path);
    if (navRole && navRole !== r.minRole) {
      violations.push(`[MISMATCH] ${r.path}: App.tsx minRole (${r.minRole}) != AdminNavAccordion minRole (${navRole})`);
    }
    const procs = ROUTE_PROCEDURE_MAP[r.path];
    if (!procs) {
      violations.push(`[UNMAPPED_ROUTE] ${r.path} is defined in App.tsx but missing in ROUTE_PROCEDURE_MAP`);
      continue;
    }
    const screenRank = ROLE_RANK[r.minRole] ?? 0;
    for (const proc of procs) {
      const procRole = PROCEDURE_ROLES[proc];
      if (!procRole) {
        violations.push(`[UNMAPPED_PROCEDURE] ${proc} called by ${r.path} is missing in PROCEDURE_ROLES`);
        continue;
      }
      const procRank = ROLE_RANK[procRole] ?? 0;
      if (screenRank > procRank) {
        violations.push(`[PRIVILEGE_PARITY_FAIL] ${r.path} 화면 등급 (${r.minRole}: ${screenRank}) > ${proc} API 등급 (${procRole}: ${procRank})`);
      }
    }
  }
  return violations;
}

export async function checkRbacParityGate(baseDir = defaultBaseDir) {
  const violations = checkRbacParity(baseDir);
  return violations.length === 0
    ? { name: "화면-API 등급 정합성 검사 (check-rbac-parity)", pass: true }
    : { name: "화면-API 등급 정합성 검사 (check-rbac-parity)", pass: false, error: violations.join("\n") };
}

if (process.argv[1] && process.argv[1].endsWith("check-rbac-parity.mjs")) {
  const violations = checkRbacParity();
  if (violations.length === 0) {
    console.log("✅ [check-rbac-parity] PASS: 모든 라우트 화면-API 등급 정합 (화면 등급 <= API 등급 100%)");
    process.exit(0);
  } else {
    console.error(`❌ [check-rbac-parity] FAIL: ${violations.length}건의 등급 불일치 발견:`);
    for (const v of violations) console.error(`  - ${v}`);
    process.exit(1);
  }
}
