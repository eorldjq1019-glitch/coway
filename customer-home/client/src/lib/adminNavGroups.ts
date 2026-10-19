import {
  LayoutDashboard, Package, Boxes, UserRound, Timer, Sparkles,
  UserCheck, Award, BookOpen, Megaphone, BarChart3, Sliders, ShieldCheck,
  ClipboardList, KeyRound, ShieldAlert, Inbox, Network, Image, Tags, BadgePercent, Settings,
  Terminal, Search, Activity, type LucideIcon,
} from "lucide-react";
import { ROLE_RANK, type UserRole } from "@shared/roles";
import { ADMIN_BASE, adminPath } from "@/lib/adminPath";

export { ROLE_RANK };

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon | any;
  minRole: "agent" | "manager" | "president" | "super_admin";
  live?: boolean;
  keywords?: string;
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
    id: "today", title: "오늘 업무", icon: LayoutDashboard, minRole: "agent",
    items: [
      { href: ADMIN_BASE, label: "지점 총괄 관제", icon: LayoutDashboard, minRole: "agent", live: true },
      { href: adminPath("/inbox"), label: "상담원 인박스", icon: Inbox, minRole: "agent", live: true },
      { href: adminPath("/customers"), label: "상담 관리", icon: UserRound, minRole: "agent" },
    ],
  },
  {
    id: "marketing", title: "고객·마케팅", icon: BarChart3, minRole: "manager",
    items: [
      { href: adminPath("/reports"), label: "성과 리포트", icon: ClipboardList, minRole: "manager" },
      { href: adminPath("/visitors"), label: "방문자 행동 분석", icon: BarChart3, minRole: "manager" },
      { href: adminPath("/marketing-consents"), label: "마케팅 수신 동의자", icon: Megaphone, minRole: "manager" },
      { href: adminPath("/growth"), label: "성장 운영(프로모션·결합)", icon: Sparkles, minRole: "manager" },
    ],
  },
  {
    id: "showroom", title: "고객 사이트", icon: Boxes, minRole: "manager",
    items: [
      { href: adminPath("/store-site"), label: "고객 사이트 관리", icon: Sliders, minRole: "manager" },
      { href: adminPath("/products"), label: "제품 관리", icon: Package, minRole: "manager" },
      { href: adminPath("/assets"), label: "이미지 자산 라이브러리", icon: Image, minRole: "manager" },
      { href: adminPath("/tags"), label: "태그 사전", icon: Tags, minRole: "manager" },
    ],
  },
  {
    id: "partners", title: "세컨드잡", icon: Megaphone, minRole: "agent",
    items: [
      { href: adminPath("/partner-leads"), label: "세컨드잡 리드", icon: UserCheck, minRole: "agent" },
      { href: adminPath("/partner-referrals"), label: "추천인 실적 & 정산", icon: Award, minRole: "agent" },
      { href: adminPath("/partner-hub"), label: "세컨드잡 운영", icon: Sliders, minRole: "manager", keywords: "운영 분석 콘텐츠 홈 화면 추천 캠페인 발송 준비 목록 사이트 설정" },
    ],
  },
  {
    id: "operations", title: "운영·설정", icon: Settings, minRole: "manager",
    items: [
      { href: adminPath("/operations"), label: "운영 관제·자동화", icon: Timer, minRole: "manager" },
      { href: adminPath("/system"), label: "고객 문구·운영 기준", icon: Settings, minRole: "president", live: true },
      { href: adminPath("/branches"), label: "지점·조직 관리", icon: Network, minRole: "president" },
      { href: adminPath("/approvals"), label: "직원 승인·권한·OTP", icon: ShieldCheck, minRole: "president" },
      { href: adminPath("/pricing-rules"), label: "가격 규칙", icon: BadgePercent, minRole: "president" },
      { href: adminPath("/legal"), label: "약관 관리", icon: BookOpen, minRole: "president" },
      { href: adminPath("/audit-logs"), label: "감사 로그", icon: ShieldAlert, minRole: "president" },
    ],
  },
  {
    id: "super_admin", title: "개발자", icon: KeyRound, minRole: "super_admin",
    items: [
      { href: adminPath("/developer/home"), label: "개발자 홈", icon: Terminal, minRole: "super_admin", live: true },
      { href: adminPath("/developer/integrations"), label: "연동·API", icon: Network, minRole: "super_admin" },
      { href: adminPath("/developer/seo"), label: "검색·SEO", icon: Search, minRole: "super_admin" },
      { href: adminPath("/developer/safety"), label: "운영 규칙·안전", icon: ShieldCheck, minRole: "super_admin" },
      { href: adminPath("/developer/features"), label: "기능 스위치", icon: Sliders, minRole: "super_admin" },
      { href: adminPath("/developer/monitoring"), label: "관제·로그", icon: Activity, minRole: "super_admin" },
    ],
  },
];

export const STOREFRONT_LINK_TEXTS = {
  defaultLabel: "스토어 보기",
  catalogHomeLabel: "스토어 홈",
  productViewLabel: "스토어 보기",
  categoryViewLabel: "스토어 보기",
  disabledTooltip: "비공개",
} as const;

export const LEGACY_SCENE_TEXTS = {
  sectionTitle: "옛 3D 쇼룸 설정(고객 스토어엔 영향 없음)",
  sceneLabel: "장면 (Scene)",
  noneOption: "선택 안 함 (고객 스토어 전용)",
  coordinatesTitle: "마커 좌표 (백분율 %)",
  desktop: "데스크톱",
  tablet: "태블릿",
  mobile: "모바일",
  left: "X (좌측 %)",
  top: "Y (상단 %)",
} as const;
