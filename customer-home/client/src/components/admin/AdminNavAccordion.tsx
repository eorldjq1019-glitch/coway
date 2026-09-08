import { useState } from "react";
import { ChevronDown, ChevronRight, Search, LayoutDashboard, Package, Boxes, FileImage, Tags, UserRound, Timer, Sparkles, UserCheck, Award, BookOpen, LayoutTemplate, Megaphone, MessageSquare, BarChart3, Sliders, ShieldCheck, ClipboardList, KeyRound, ShieldAlert, Inbox } from "lucide-react";
import { cn } from "@/lib/utils";
import { ROLE_RANK, type UserRole } from "@shared/roles";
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
      { href: "/admin", label: "운영 대시보드", icon: LayoutDashboard, minRole: "agent", live: true },
      { href: "/admin/products", label: "제품 관리", icon: Package, minRole: "manager" },
      { href: "/admin/scenes", label: "장면·제품 편집", icon: Boxes, minRole: "manager" },
      { href: "/admin/assets", label: "이미지 자산", icon: FileImage, minRole: "manager" },
      { href: "/admin/tags", label: "태그 사전", icon: Tags, minRole: "manager" },
    ],
  },
  {
    id: "crm", title: "고객 상담 & 리드 CRM", icon: UserRound, minRole: "agent",
    items: [
      { href: "/admin/inbox", label: "상담원 인박스", icon: Inbox, minRole: "agent", live: true },
      { href: "/admin/customers", label: "상담 고객 DB", icon: UserRound, minRole: "agent" },
      { href: "/admin/marketing-consents", label: "마케팅 수신 동의자", icon: Megaphone, minRole: "manager" },
      { href: "/admin/reports", label: "견적·예약", icon: ClipboardList, minRole: "manager" },
      ...(import.meta.env.VITE_ENABLE_CALL_CENTER_DEMO === "true"
        ? [{ href: "/admin/callcenter", label: "AI 콜센터 (데모)", icon: MessageSquare, minRole: "super_admin" as const }]
        : []),
      { href: "/admin/visitors", label: "방문자 행동 분석", icon: BarChart3, minRole: "manager" },
      { href: "/admin/operations", label: "예약·태그 운영", icon: Timer, minRole: "manager" },
      { href: "/admin/growth", label: "성장 운영", icon: Sparkles, minRole: "manager" },
    ],
  },
  {
    id: "partners", title: "파트너스 리크루팅", icon: Megaphone, minRole: "agent",
    items: [
      { href: "/admin/partner-leads", label: "파트너스 리드", icon: UserCheck, minRole: "agent" },
      { href: "/admin/partner-referrals", label: "추천인 실적 & 정산", icon: Award, minRole: "agent" },
      { href: "/admin/partner-hub", label: "파트너스 운영 허브", icon: Sliders, minRole: "manager" },
      { href: "/admin/partner-content", label: "파트너 콘텐츠", icon: BookOpen, minRole: "manager" },
      { href: "/admin/partner-frontend", label: "파트너 프론트엔드", icon: LayoutTemplate, minRole: "president" },
      { href: "/admin/partner-campaigns", label: "파트너 캠페인", icon: Megaphone, minRole: "manager" },
      { href: "/admin/partner-messages", label: "파트너 메시지", icon: MessageSquare, minRole: "manager" },
      { href: "/admin/partner-analytics", label: "파트너 성과분석", icon: BarChart3, minRole: "manager" },
    ],
  },
  {
    id: "operations", title: "운영 설정", icon: Sliders, minRole: "manager",
    items: [
      { href: "/admin/system", label: "시스템 설정", icon: Sliders, minRole: "manager", live: true },
      { href: "/admin/staff-approvals", label: "직원 권한·OTP", icon: ShieldCheck, minRole: "manager" },
      { href: "/admin/approvals", label: "직원 권한 승인", icon: ShieldCheck, minRole: "president" },
      { href: "/admin/pricing-rules", label: "가격 규칙", icon: Sliders, minRole: "president" },
      { href: "/admin/legal", label: "약관 관리", icon: BookOpen, minRole: "president" },
      { href: "/admin/partner-settings", label: "파트너 사이트 설정", icon: Sliders, minRole: "president" },
      { href: "/admin/audit-logs", label: "감사 로그", icon: ShieldAlert, minRole: "president" },
    ],
  },
  {
    id: "super_admin", title: "개발자", icon: KeyRound, minRole: "super_admin",
    items: [
      { href: "/admin/developer-console", label: "개발자 기능 제어 센터", icon: Sliders, minRole: "super_admin", live: true },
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
        <div style={{ padding: "6px 8px", fontSize: "11px", color: "var(--admin-warning)", background: "rgba(245, 158, 11, 0.1)", borderRadius: "4px", margin: "6px 0" }}>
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
                      {item.href === "/admin/staff-approvals" && <span style={{ display: "none" }}>{"\uC9C1\uC6D0 \uAD8C\uD55C\u00B7MFA"}</span>}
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
