import {
  LayoutDashboard, Package, Boxes, UserRound, Sparkles,
  UserCheck, Award, BookOpen, Megaphone, BarChart3, Sliders, ShieldCheck,
  KeyRound, ShieldAlert, Inbox, Network, BadgePercent, Settings,
  Terminal, Search, Activity, type LucideIcon,
} from "lucide-react";
import { ROLE_RANK, type UserRole } from "@shared/roles";
import type { MenuId } from "@shared/roleMenuPerms";
import { ADMIN_BASE, adminPath } from "@/lib/adminPath";

export { ROLE_RANK };

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon | any;
  minRole: "agent" | "manager" | "president" | "super_admin";
  menuId?: MenuId | string;
  live?: boolean;
  keywords?: string;
  section?: string;
}

export interface NavGroup {
  id: string;
  title: string;
  icon: LucideIcon | any;
  minRole: "agent" | "manager" | "president" | "super_admin";
  items: NavItem[];
}

export function matchesNavSearch(item: NavItem, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return item.label.toLowerCase().includes(q) || Boolean(item.keywords?.toLowerCase().includes(q));
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: "today", title: "업무", icon: LayoutDashboard, minRole: "agent",
    items: [
      { section: "상담", href: ADMIN_BASE, label: "오늘 지점 현황", icon: LayoutDashboard, minRole: "agent", menuId: "dashboard", live: true },
      { section: "상담", href: adminPath("/inbox"), label: "내 상담 목록", icon: Inbox, minRole: "agent", menuId: "inbox", live: true },
      { section: "상담", href: adminPath("/customers"), label: "상담 관리", icon: UserRound, minRole: "agent", menuId: "customers" },
      { section: "실적", href: adminPath("/insights"), label: "상담 성과 분석", icon: BarChart3, minRole: "manager", menuId: "insights" },
    ],
  },
  {
    id: "showroom", title: "고객 사이트", icon: Boxes, minRole: "manager",
    items: [
      { section: "화면·제품", href: adminPath("/store-site"), label: "고객 사이트 관리", icon: Sliders, minRole: "manager", menuId: "storeSite" },
      { section: "화면·제품", href: adminPath("/products"), label: "제품 관리", icon: Package, minRole: "manager", menuId: "products" },
      { section: "혜택", href: adminPath("/growth"), label: "고객 혜택·추천 설정", icon: Sparkles, minRole: "manager", menuId: "growth" },
    ],
  },
  {
    id: "partners", title: "장팀장렌탈", icon: Megaphone, minRole: "agent",
    items: [
      { section: "지원자", href: adminPath("/partner-leads"), label: "장팀장렌탈 지원자", icon: UserCheck, minRole: "agent", menuId: "partnerLeads" },
      { section: "실적·정산", href: adminPath("/partner-referrals"), label: "추천인 실적·정산", icon: Award, minRole: "manager", menuId: "partnerReferrals" },
      { section: "운영", href: adminPath("/partner-hub"), label: "장팀장렌탈 운영", icon: Sliders, minRole: "manager", menuId: "partnerHub", keywords: "운영 분석 콘텐츠 홈 화면 추천 캠페인 발송 준비 목록 사이트 설정" },
    ],
  },
  {
    id: "operations", title: "운영 설정", icon: Settings, minRole: "president",
    items: [
      { section: "현황", href: adminPath("/overview"), label: "전체 지점 현황", icon: LayoutDashboard, minRole: "president", menuId: "overview" },
      { section: "조직·권한", href: adminPath("/branches"), label: "지점·조직 관리", icon: Network, minRole: "president", menuId: "branches" },
      { section: "조직·권한", href: adminPath("/approvals"), label: "직원 승인·권한·2단계 인증", icon: ShieldCheck, minRole: "president", menuId: "approvals" },
      { section: "조직·권한", href: adminPath("/role-permissions"), label: "직급별 메뉴 권한", icon: ShieldCheck, minRole: "president" },
      { section: "가격·문구", href: adminPath("/system"), label: "고객 문구·운영 기준", icon: Settings, minRole: "president", menuId: "system", live: true },
      { section: "가격·문구", href: adminPath("/pricing-rules"), label: "가격 규칙", icon: BadgePercent, minRole: "president", menuId: "pricingRules" },
      { section: "가격·문구", href: adminPath("/legal"), label: "약관 관리", icon: BookOpen, minRole: "president", menuId: "legal" },
      { section: "고객 정보·기록", href: adminPath("/marketing-consents"), label: "마케팅 수신 동의자", icon: Megaphone, minRole: "president", menuId: "marketingConsents" },
      { section: "고객 정보·기록", href: adminPath("/audit-logs"), label: "감사 로그", icon: ShieldAlert, minRole: "president", menuId: "auditLogs" },
    ],
  },
  {
    id: "super_admin", title: "개발자", icon: KeyRound, minRole: "super_admin",
    items: [
      { section: "연동", href: adminPath("/developer/integrations"), label: "연동·API", icon: Network, minRole: "super_admin" },
      { section: "연동", href: adminPath("/developer/seo"), label: "검색·SEO", icon: Search, minRole: "super_admin" },
      { section: "운영", href: adminPath("/developer/home"), label: "개발자 홈", icon: Terminal, minRole: "super_admin", live: true },
      { section: "운영", href: adminPath("/developer/safety"), label: "운영 규칙·안전", icon: ShieldCheck, minRole: "super_admin" },
      { section: "운영", href: adminPath("/developer/features"), label: "기능 스위치", icon: Sliders, minRole: "super_admin" },
      { section: "운영", href: adminPath("/developer/monitoring"), label: "모니터링·기록", icon: Activity, minRole: "super_admin" },
    ],
  },
];

export const STOREFRONT_LINK_TEXTS = {
  defaultLabel: "고객 사이트 보기",
  catalogHomeLabel: "고객 사이트 홈",
  productViewLabel: "고객 사이트 보기",
  categoryViewLabel: "고객 사이트 보기",
  disabledTooltip: "비공개",
} as const;

export const LEGACY_SCENE_TEXTS = {
  sectionTitle: "옛 3D 쇼룸 설정(고객 스토어엔 영향 없음)",
  sceneLabel: "장면 (Scene)",
  noneOption: "선택 안 함 (고객 스토어 전용)",
  coordinatesTitle: "마커 좌표 (백분율 %)",
  presetKitchen: "주방 전경",
  presetLiving: "거실 전경",
} as const;
