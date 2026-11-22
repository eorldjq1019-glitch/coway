// MENUFLAG1: 관리자 사이드바 메뉴를 개발자 기능 스위치에서 묶음째·하나씩 끄고 켠다(사장님 11-22).
// 기능 스위치 화면("/developer/features")은 끄면 되돌릴 길이 막혀 넣지 않는다. 첫 화면("/")은 끄면 보이는 첫 메뉴로 보낸다(MENUFLAG2).
export interface MenuFlagDef {
  key: string;
  path: string;
  label: string;
  group: string;
}

export const MENU_FLAG_GROUP_LABELS: Record<string, string> = {
  today: "업무",
  showroom: "고객 사이트",
  partners: "장팀장렌탈",
  operations: "운영 설정",
  super_admin: "개발자",
};

export const MENU_FLAG_DEFS: readonly MenuFlagDef[] = [
  { key: "menu_dashboard", path: "/", label: "오늘 지점 현황", group: "today" },
  { key: "menu_inbox", path: "/inbox", label: "내 상담 목록", group: "today" },
  { key: "menu_customers", path: "/customers", label: "상담 관리", group: "today" },
  { key: "menu_insights", path: "/insights", label: "상담 성과 분석", group: "today" },
  { key: "menu_store_site", path: "/store-site", label: "고객 사이트 관리", group: "showroom" },
  { key: "menu_products", path: "/products", label: "제품 관리", group: "showroom" },
  { key: "menu_growth", path: "/growth", label: "고객 혜택·추천 설정", group: "showroom" },
  { key: "menu_partner_dashboard", path: "/partner-dashboard", label: "장팀장렌탈 현황", group: "partners" },
  { key: "menu_partner_leads", path: "/partner-leads", label: "장팀장렌탈 지원자", group: "partners" },
  { key: "menu_partner_referrals", path: "/partner-referrals", label: "추천인 실적·정산", group: "partners" },
  { key: "menu_partner_hub", path: "/partner-hub", label: "장팀장렌탈 운영", group: "partners" },
  { key: "menu_overview", path: "/overview", label: "전체 지점 현황", group: "operations" },
  { key: "menu_branches", path: "/branches", label: "지점·조직 관리", group: "operations" },
  { key: "menu_approvals", path: "/approvals", label: "직원 승인·권한·2단계 인증", group: "operations" },
  { key: "menu_role_permissions", path: "/role-permissions", label: "직급별 메뉴 권한", group: "operations" },
  { key: "menu_system", path: "/system", label: "고객 문구·운영 기준", group: "operations" },
  { key: "menu_pricing_rules", path: "/pricing-rules", label: "가격 규칙", group: "operations" },
  { key: "menu_legal", path: "/legal", label: "약관 관리", group: "operations" },
  { key: "menu_marketing_consents", path: "/marketing-consents", label: "마케팅 수신 동의자", group: "operations" },
  { key: "menu_audit_logs", path: "/audit-logs", label: "감사 로그", group: "operations" },
  { key: "menu_developer_integrations", path: "/developer/integrations", label: "연동·API", group: "super_admin" },
  { key: "menu_developer_seo", path: "/developer/seo", label: "검색·SEO", group: "super_admin" },
  { key: "menu_developer_home", path: "/developer/home", label: "개발자 홈", group: "super_admin" },
  { key: "menu_developer_safety", path: "/developer/safety", label: "운영 규칙·안전", group: "super_admin" },
  { key: "menu_developer_monitoring", path: "/developer/monitoring", label: "모니터링·기록", group: "super_admin" },
];

export const MENU_FLAG_KEYS: readonly string[] = MENU_FLAG_DEFS.map((d) => d.key);
const KEY_BY_PATH = new Map(MENU_FLAG_DEFS.map((d) => [d.path, d.key] as const));

export function menuFlagKeyOf(path: string): string | undefined {
  return KEY_BY_PATH.get(path);
}

export function isMenuFlagKey(key: string): boolean {
  return MENU_FLAG_KEYS.includes(key);
}

export function menuFlagCategoryOf(group: string): `MENU_${string}` {
  return `MENU_${group}`;
}

export function menuFlagCategoryLabel(category: string): string | undefined {
  if (!category.startsWith("MENU_")) return undefined;
  const label = MENU_FLAG_GROUP_LABELS[category.slice(5)];
  return label ? `메뉴 · ${label}` : undefined;
}

export function menuFlagDescription(def: MenuFlagDef): string {
  return `관리자 사이드바의 '${def.label}' 메뉴를 모든 직급에게 숨기고, ${def.path} 주소로 들어오면 꺼진 기능 안내를 보여 줍니다. 서버 자료 요청은 막지 않습니다.`;
}

export const MENU_FLAG_DISABLED_MESSAGE = "이 메뉴는 개발자 기능 스위치에서 꺼져 있습니다.";
