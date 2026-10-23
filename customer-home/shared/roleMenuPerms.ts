export const MENU_IDS = [
  "dashboard",
  "inbox",
  "customers",
  "insights",
  "storeSite",
  "products",
  "growth",
  "partnerLeads",
  "partnerReferrals",
  "partnerHub",
  "overview",
  "branches",
  "approvals",
  "system",
  "pricingRules",
  "legal",
  "marketingConsents",
  "auditLogs",
] as const;

export type MenuId = (typeof MENU_IDS)[number];

export const FIELD_STAFF_MENU_ROLES = ["agent", "manager", "branch_manager"] as const;
export type FieldStaffMenuRole = (typeof FIELD_STAFF_MENU_ROLES)[number];

export const MENU_DEFAULT_MIN_ROLE: Record<MenuId, "agent" | "manager" | "president"> = {
  dashboard: "agent",
  inbox: "agent",
  customers: "agent",
  insights: "manager",
  storeSite: "manager",
  products: "manager",
  growth: "manager",
  partnerLeads: "agent",
  partnerReferrals: "agent",
  partnerHub: "manager",
  overview: "president",
  branches: "president",
  approvals: "president",
  system: "president",
  pricingRules: "president",
  legal: "president",
  marketingConsents: "president",
  auditLogs: "president",
};

export type RoleMenuGrants = Record<MenuId, Record<FieldStaffMenuRole, boolean>>;

export function defaultGrants(): RoleMenuGrants {
  const grants = {} as RoleMenuGrants;
  for (const id of MENU_IDS) {
    const minRole = MENU_DEFAULT_MIN_ROLE[id];
    grants[id] = {
      agent: minRole === "agent",
      manager: minRole === "agent" || minRole === "manager",
      branch_manager: minRole === "agent" || minRole === "manager",
    };
  }
  return grants;
}

export function normalizeGrants(raw: unknown): RoleMenuGrants {
  const result = {} as RoleMenuGrants;
  const isObj = raw !== null && typeof raw === "object" && !Array.isArray(raw);
  const map = isObj ? (raw as Record<string, unknown>) : null;

  for (const id of MENU_IDS) {
    const row = map && typeof map[id] === "object" && map[id] !== null && !Array.isArray(map[id])
      ? (map[id] as Record<string, unknown>)
      : null;

    result[id] = {
      agent: typeof row?.agent === "boolean" ? row.agent : false,
      manager: typeof row?.manager === "boolean" ? row.manager : false,
      branch_manager: typeof row?.branch_manager === "boolean" ? row.branch_manager : false,
    };
  }
  return result;
}

export function canAccessMenu(role: unknown, menuId: string, grants?: unknown): boolean {
  if (!MENU_IDS.includes(menuId as MenuId)) return false;

  const r = role === "developer" ? "super_admin" : typeof role === "string" ? role : "";
  if (r === "president" || r === "super_admin") return true;
  if (r !== "agent" && r !== "manager" && r !== "branch_manager") return false;

  if (!grants || typeof grants !== "object") return false;
  const g = grants as Record<string, Record<string, unknown>>;
  return g[menuId]?.[r] === true;
}
