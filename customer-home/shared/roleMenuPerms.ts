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
  "partnerDashboard",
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
  partnerDashboard: "agent", // 사장님 11-22: 전 직급 기본 공개, 권한 표에서 끔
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

// 나중에 추가된 메뉴: 저장된 권한 문서에 키 자체가 없으면 기본 줄을 쓴다(이미 저장한 회사에서 새 메뉴가 숨지 않게).
export const LATE_ADDED_MENUS: readonly MenuId[] = ["partnerDashboard"];
export function fillLateMenuDefaults(raw: unknown): unknown {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return raw;
  const map = raw as Record<string, unknown>;
  const missing = LATE_ADDED_MENUS.filter((id) => map[id] === undefined);
  if (missing.length === 0) return raw;
  const dflt = defaultGrants();
  const out: Record<string, unknown> = { ...map };
  for (const id of missing) out[id] = { ...dflt[id] };
  return out;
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
