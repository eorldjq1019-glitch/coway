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
  partnerReferrals: "manager", // 사장님 10-23: 상담원 기본 잠금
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

// 코덱스 r1·A안(사장님 확인 대기): 운영 설정 8개 메뉴는 현장 3직급에게 켤 수 없다 — 저장값이 true 여도 false.
export const PRESIDENT_ONLY_MENUS: readonly MenuId[] = MENU_IDS.filter((id) => MENU_DEFAULT_MIN_ROLE[id] === "president");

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

    const locked = PRESIDENT_ONLY_MENUS.includes(id);
    result[id] = {
      agent: !locked && row?.agent === true,
      manager: !locked && row?.manager === true,
      branch_manager: !locked && row?.branch_manager === true,
    };
  }
  return result;
}

export function canAccessMenu(role: unknown, menuId: string, grants?: unknown): boolean {
  if (!MENU_IDS.includes(menuId as MenuId)) return false;

  const r = role === "developer" ? "super_admin" : typeof role === "string" ? role : "";
  if (r === "president" || r === "super_admin") return true;
  if (r !== "agent" && r !== "manager" && r !== "branch_manager") return false;
  if (PRESIDENT_ONLY_MENUS.includes(menuId as MenuId)) return false;

  if (!grants || typeof grants !== "object") return false;
  const g = grants as Record<string, Record<string, unknown>>;
  return g[menuId]?.[r] === true;
}
