import path from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_APP_DIR = path.resolve(__dirname, "../..");

export const ROLE_RANK = {
  pending: 0,
  rejected: 0,
  agent: 1,
  manager: 2,
  branch_manager: 3,
  president: 4,
  super_admin: 5,
};

export const ADMIN_NAV_ITEMS = [
  { href: "", minRole: "agent" },
  { href: "/inbox", minRole: "agent" },
  { href: "/customers", minRole: "agent" },
  { href: "/insights", minRole: "manager" },
  { href: "/marketing-consents", minRole: "manager" },
  { href: "/growth", minRole: "manager" },
  { href: "/store-site", minRole: "manager" },
  { href: "/products", minRole: "manager" },
  { href: "/assets", minRole: "manager" },
  { href: "/tags", minRole: "manager" },
  { href: "/partner-leads", minRole: "agent" },
  { href: "/partner-referrals", minRole: "agent" },
  { href: "/partner-hub", minRole: "manager" },
  { href: "/operations", minRole: "manager" },
  { href: "/system", minRole: "president" },
  { href: "/branches", minRole: "president" },
  { href: "/approvals", minRole: "president" },
  { href: "/pricing-rules", minRole: "president" },
  { href: "/legal", minRole: "president" },
  { href: "/audit-logs", minRole: "president" },
  { href: "/developer/home", minRole: "super_admin" },
  { href: "/developer/integrations", minRole: "super_admin" },
  { href: "/developer/seo", minRole: "super_admin" },
  { href: "/developer/safety", minRole: "super_admin" },
  { href: "/developer/features", minRole: "super_admin" },
  { href: "/developer/monitoring", minRole: "super_admin" },
];

export const ALL_ADMIN_ROUTES = ADMIN_NAV_ITEMS.map((item) => item.href);

export function getRoutesForRole(role) {
  if (role === "developer") {
    return ADMIN_NAV_ITEMS.filter((item) => item.href.startsWith("/developer/")).map((item) => item.href);
  }

  const roleKey = role === "developer" ? "super_admin" : role;
  const userRank = ROLE_RANK[roleKey] ?? 0;

  return ADMIN_NAV_ITEMS.filter((item) => {
    if (item.href.startsWith("/developer/")) return false;
    const reqRank = ROLE_RANK[item.minRole] ?? 99;
    return userRank >= reqRank;
  }).map((item) => item.href);
}

export const COMPONENT_ROUTE_MAP = {
  AdminStoreSite: "/store-site",
  AdminDashboard: "",
  AdminAuditLogs: "/audit-logs",
  AdminTagManager: "/tags",
  AdminOperationsMonitor: "/operations",
  AdminCustomers: "/customers",
  AdminGrowthStudio: "/growth",
  AdminAssetsGallery: "/assets",
  AdminProductCatalog: "/products",
  AdminUserApproval: "/approvals",
  AdminBranchManager: "/branches",
  AdminPartnerLeads: "/partner-leads",
  AdminReferralPerformance: "/partner-referrals",
  AdminPartnerHub: "/partner-hub",
  AdminPartnerContent: "/partner-content",
  AdminPartnerFrontend: "/partner-frontend",
  AdminPartnerCampaigns: "/partner-campaigns",
  AdminPartnerMessages: "/partner-messages",
  AdminPartnerAnalytics: "/partner-analytics",
  AdminPartnerSiteSettings: "/partner-settings",
  AdminCallCenter: "/callcenter",
  AdminDeveloper: "/developer/home",
  AdminOpsDashboard: "/insights",
  AdminInbox: "/inbox",
  AdminPricingRules: "/pricing-rules",
  AdminMarketingConsents: "/marketing-consents",
  AdminLegalDocs: "/legal",
  AdminSystem: "/system",
};

export const SUBDIR_ROUTE_MAP = {
  "partner-leads": "/partner-leads",
  "partner-hub": "/partner-hub",
  customers: "/customers",
  products: "/products",
  operations: "/operations",
  insights: "/insights",
  dashboard: "",
};

export function getChangedAdminRoutes(baseDir = DEFAULT_APP_DIR, originRef = "origin/main") {
  let diffOutput = "";
  try {
    diffOutput = execSync(`git diff --name-only ${originRef} HEAD`, {
      cwd: baseDir,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    });
  } catch {
    try {
      diffOutput = execSync("git diff --name-only HEAD~1 HEAD", {
        cwd: baseDir,
        encoding: "utf8",
        stdio: ["pipe", "pipe", "pipe"],
      });
    } catch {
      return [...ALL_ADMIN_ROUTES];
    }
  }

  const lines = diffOutput.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const relevantFiles = lines.filter((f) => {
    const norm = f.replace(/\\/g, "/");
    return /client\/src\/pages\/Admin[^/]+\.tsx$/.test(norm) || /client\/src\/components\/admin\//.test(norm);
  });

  if (relevantFiles.length === 0) {
    return [];
  }

  const changedRouteSet = new Set();
  for (const f of relevantFiles) {
    const norm = f.replace(/\\/g, "/");
    const pageMatch = norm.match(/client\/src\/pages\/(Admin[^/]+)\.tsx$/);
    if (pageMatch) {
      const compName = pageMatch[1];
      if (compName in COMPONENT_ROUTE_MAP) {
        changedRouteSet.add(COMPONENT_ROUTE_MAP[compName]);
        continue;
      }
      return [...ALL_ADMIN_ROUTES];
    }

    const compMatch = norm.match(/client\/src\/components\/admin\/([^/]+)/);
    if (compMatch) {
      const subDir = compMatch[1];
      if (subDir in SUBDIR_ROUTE_MAP) {
        changedRouteSet.add(SUBDIR_ROUTE_MAP[subDir]);
        continue;
      }
      return [...ALL_ADMIN_ROUTES];
    }

    return [...ALL_ADMIN_ROUTES];
  }

  return Array.from(changedRouteSet);
}

export function getExecutionPlan() {
  return [
    { role: "president", routes: getRoutesForRole("president"), themes: ["light", "dark"] },
    { role: "developer", routes: getRoutesForRole("developer"), themes: ["light"] },
    { role: "agent", routes: getRoutesForRole("agent"), themes: ["light"] },
    { role: "manager", routes: getRoutesForRole("manager"), themes: ["light"] },
    { role: "branch_manager", routes: getRoutesForRole("branch_manager"), themes: ["light"] },
  ];
}
