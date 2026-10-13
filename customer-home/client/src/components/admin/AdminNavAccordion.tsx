import { useState } from "react";
import { ChevronDown, ChevronRight, Search, LayoutDashboard, Package, Boxes, UserRound, Timer, Sparkles, UserCheck, Award, BookOpen, Megaphone, MessageSquare, BarChart3, Sliders, ShieldCheck, ClipboardList, KeyRound, ShieldAlert, Inbox, Network } from "lucide-react";
import { cn } from "@/lib/utils";
import { ROLE_RANK, type UserRole } from "@shared/roles";
import { isNavVisible } from "@shared/adminNavFlags";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
import { ADMIN_BASE, adminPath } from "@/lib/adminPath";
import { AdminNavSearchNotice } from "./AdminNavSearchNotice";
import "./AdminNavAccordion.css";

export { ROLE_RANK };

export interface NavItem {
  href: string;
  label: string;
  icon: any;
  minRole: "agent" | "manager" | "president" | "super_admin";
  live?: boolean;
}

export interface NavGroup {
  id: string;
  title: string;
  icon: any;
  minRole: "agent" | "manager" | "president" | "super_admin";
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: "showroom", title: "홈쇼룸 & 카탈로그", icon: Boxes, minRole: "agent",
    items: [
      { href: ADMIN_BASE, label: "지점 총괄 관제", icon: LayoutDashboard, minRole: "agent", live: true },
      { href: adminPath("/products"), label: "제품 관리", icon: Package, minRole: "manager" },
      { href: adminPath("/scenes"), label: "장면·제품 편집", icon: Boxes, minRole: "manager" },
      { href: adminPath("/assets"), label: "이미지 자산 라이브러리", icon: Boxes, minRole: "manager" },
      { href: adminPath("/tags"), label: "태그 사전", icon: ClipboardList, minRole: "manager" },
    ],
  },
  {
    id: "crm", title: "고객 상담 & 리드 CRM", icon: UserRound, minRole: "agent",
    items: [
      { href: adminPath("/inbox"), label: "상담원 인박스", icon: Inbox, minRole: "agent", live: true },
      { href: adminPath("/customers"), label: "상담 관리", icon: UserRound, minRole: "agent" },
      { href: adminPath("/marketing-consents"), label: "마케팅 수신 동의자", icon: Megaphone, minRole: "manager" },
      { href: adminPath("/reports"), label: "성과 리포트", icon: ClipboardList, minRole: "manager" },
      { href: adminPath("/callcenter"), label: "AI 콜센터 (데모)", icon: MessageSquare, minRole: "super_admin" },
      { href: adminPath("/visitors"), label: "방문자 행동 분석", icon: BarChart3, minRole: "manager" },
      { href: adminPath("/operations"), label: "운영 관제·자동화", icon: Timer, minRole: "manager" },
      { href: adminPath("/growth"), label: "성장 운영(프로모션·결합)", icon: Sparkles, minRole: "manager" },
    ],
  },
  {
    id: "partners", title: "세컨드잡 리크루팅", icon: Megaphone, minRole: "agent",
    items: [
      { href: adminPath("/partner-leads"), label: "세컨드잡 리드", icon: UserCheck, minRole: "agent" },
      { href: adminPath("/partner-referrals"), label: "추천인 실적 & 정산", icon: Award, minRole: "agent" },
      { href: adminPath("/partner-hub"), label: "세컨드잡 운영 허브", icon: Sliders, minRole: "manager" },
      { href: adminPath("/partner-content"), label: "콘텐츠 스튜디오", icon: BookOpen, minRole: "manager" },
      { href: adminPath("/partner-frontend"), label: "세컨드잡 홈 화면", icon: LayoutDashboard, minRole: "president" },
      { href: adminPath("/partner-campaigns"), label: "추천 캠페인", icon: Megaphone, minRole: "manager" },
      { href: adminPath("/partner-messages"), label: "발송 준비 목록", icon: MessageSquare, minRole: "manager" },
      { href: adminPath("/partner-analytics"), label: "운영 분석", icon: BarChart3, minRole: "manager" },
      { href: adminPath("/partner-settings"), label: "사이트 설정", icon: Sliders, minRole: "president" },
    ],
  },
  {
    id: "operations", title: "운영 설정", icon: Sliders, minRole: "manager",
    items: [
      { href: adminPath("/system"), label: "시스템 설정", icon: Sliders, minRole: "president", live: true },
      { href: adminPath("/branches"), label: "지점·조직 관리", icon: Network, minRole: "president" },
      { href: adminPath("/approvals"), label: "직원 승인·권한·OTP", icon: ShieldCheck, minRole: "president" },
      { href: adminPath("/pricing-rules"), label: "가격 규칙", icon: Sliders, minRole: "president" },
      { href: adminPath("/legal"), label: "약관 관리", icon: BookOpen, minRole: "president" },
      { href: adminPath("/audit-logs"), label: "감사 로그", icon: ShieldAlert, minRole: "president" },
    ],
  },
  {
    id: "super_admin", title: "개발자", icon: KeyRound, minRole: "super_admin",
    items: [
      { href: adminPath("/developer-console"), label: "개발자 기능 제어 센터", icon: Sliders, minRole: "super_admin", live: true },
    ],
  },
];

interface AdminNavAccordionProps {
  currentPath: string;
  userRole: string;
  onNavigate: (href: string) => void;
}

export function AdminNavAccordion({ currentPath, userRole, onNavigate }: AdminNavAccordionProps) {
  const [search, setSearch] = useState("");
  const { flagRecord } = useFeatureFlags();
  const userRank = ROLE_RANK[userRole as UserRole] ?? 0;

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const g of NAV_GROUPS) {
      init[g.id] = g.items.some((i) => i.href === currentPath);
    }
    return init;
  });

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const hasEmail = search.includes("@");
  const isSearching = !hasEmail && search.trim().length > 0;
  const lowerSearch = search.trim().toLowerCase();

  const filteredGroups = NAV_GROUPS.filter((g) => userRank >= (ROLE_RANK[g.minRole] ?? 0)).map((group) => {
    const visibleItems = group.items
      .filter((item) => userRank >= (ROLE_RANK[item.minRole] ?? 0))
      .filter((item) => isNavVisible(item.href.slice(ADMIN_BASE.length) || "/", flagRecord ?? {}))
      .filter((item) => !isSearching || item.label.toLowerCase().includes(lowerSearch));
    return { ...group, visibleItems };
  }).filter((g) => g.visibleItems.length > 0);

  return (
    <div>
      <div className="admin-nav-search">
        <Search size={14} className="admin-nav-search-icon" />
        <input
          type="search"
          name="admin-menu-filter"
          autoComplete="off"
          data-1p-ignore
          data-lpignore="true"
          spellCheck={false}
          className="admin-nav-search-input"
          placeholder="메뉴 / 기능 검색..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {hasEmail && (
        <div style={{ padding: "6px 8px", fontSize: "11px", color: "var(--admin-warning-text)", background: "rgba(245, 158, 11, 0.1)", borderRadius: "4px", margin: "6px 0" }}>
          이메일 형식 감지: 메뉴 필터가 비활성화되었습니다.
        </div>
      )}

      {(hasEmail || (isSearching && filteredGroups.length === 0)) && (
        <AdminNavSearchNotice hasEmail={hasEmail} onClear={() => setSearch("")} />
      )}

      <nav className="admin-nav-accordion" aria-label="사이드바 메뉴">
        {filteredGroups.map((group) => {
          const hasActive = group.visibleItems.some((i) => i.href === currentPath);
          const isOpen = isSearching ? true : Boolean(openGroups[group.id] || hasActive);

          return (
            <div className="admin-nav-group" key={group.id}>
              <button
                type="button"
                className={cn("admin-nav-group-header", hasActive && "has-active")}
                onClick={() => toggleGroup(group.id)}
              >
                <div className="admin-nav-group-title">
                  <group.icon size={14} />
                  <span>{group.title}</span>
                </div>
                {isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              </button>

              {isOpen && (
                <div className="admin-nav-group-items">
                  {group.visibleItems.map((item) => (
                    <button
                      key={item.href}
                      type="button"
                      className={cn("admin-nav-item", currentPath === item.href && "is-active")}
                      onClick={() => onNavigate(item.href)}
                    >
                      <item.icon size={14} className="nav-item-icon" />
                      <span className="nav-item-label">{item.label}</span>
                      {item.live && <span className="nav-live-badge">LIVE</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </div>
  );
}
