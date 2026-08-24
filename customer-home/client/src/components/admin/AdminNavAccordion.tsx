import { useState } from "react";
import { ChevronDown, ChevronRight, Search, LayoutDashboard, Package, Boxes, FileImage, Tags, UserRound, Timer, Sparkles, UserCheck, Award, BookOpen, LayoutTemplate, Megaphone, MessageSquare, BarChart3, Sliders, ShieldCheck, ClipboardList, KeyRound } from "lucide-react";
import { cn } from "@/lib/utils";
import "./AdminNavAccordion.css";

export interface NavItem {
  href: string;
  label: string;
  icon: any;
  minRole: "agent" | "manager" | "president" | "developer";
  live?: boolean;
}

export interface NavGroup {
  id: string;
  title: string;
  icon: any;
  minRole: "agent" | "manager" | "president" | "developer";
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: "showroom",
    title: "홈쇼룸 & 카탈로그",
    icon: Boxes,
    minRole: "agent",
    items: [
      { href: "/admin", label: "운영 대시보드", icon: LayoutDashboard, minRole: "agent", live: true },
      { href: "/admin/products", label: "제품 관리", icon: Package, minRole: "manager" },
      { href: "/admin/scenes", label: "장면·제품 편집", icon: Boxes, minRole: "manager" },
      { href: "/admin/assets", label: "이미지 자산", icon: FileImage, minRole: "manager" },
      { href: "/admin/tags", label: "태그 사전", icon: Tags, minRole: "manager" },
    ],
  },
  {
    id: "crm",
    title: "고객 상담 & 리드 CRM",
    icon: UserRound,
    minRole: "agent",
    items: [
      { href: "/admin/customers", label: "상담 고객 DB", icon: UserRound, minRole: "agent" },
      { href: "/admin/operations", label: "예약·태그 운영", icon: Timer, minRole: "manager" },
      { href: "/admin/growth", label: "성장 운영", icon: Sparkles, minRole: "manager" },
    ],
  },
  {
    id: "partners",
    title: "파트너스 리크루팅",
    icon: Megaphone,
    minRole: "agent",
    items: [
      { href: "/admin/partner-leads", label: "파트너스 리드", icon: UserCheck, minRole: "agent" },
      { href: "/admin/partner-referrals", label: "추천인 실적", icon: Award, minRole: "agent" },
      { href: "/admin/partner-content", label: "파트너스 콘텐츠", icon: BookOpen, minRole: "manager" },
      { href: "/admin/partner-frontend", label: "프론트엔드 편집", icon: LayoutTemplate, minRole: "president" },
      { href: "/admin/partner-campaigns", label: "파트너스 캠페인", icon: Megaphone, minRole: "manager" },
      { href: "/admin/partner-messages", label: "자동 발송 준비", icon: MessageSquare, minRole: "manager" },
      { href: "/admin/partner-analytics", label: "파트너스 분석", icon: BarChart3, minRole: "manager" },
      { href: "/admin/partner-settings", label: "파트너스 설정", icon: Sliders, minRole: "president" },
    ],
  },
  {
    id: "master",
    title: "본사 & 시스템 마스터",
    icon: KeyRound,
    minRole: "president",
    items: [
      { href: "/admin/approvals", label: "관리자 승인 센터", icon: ShieldCheck, minRole: "president" },
      { href: "/admin/audit", label: "감사 로그", icon: ClipboardList, minRole: "president" },
      { href: "/admin/enterprise", label: "엔터프라이즈 센터", icon: KeyRound, minRole: "president" },
    ],
  },
];

const ROLE_RANK: Record<string, number> = {
  developer: 4, super_admin: 4, president: 3, manager: 2, agent: 1, pending: 0,
};

interface AdminNavAccordionProps {
  currentPath: string;
  userRole: string;
  onNavigate: (href: string) => void;
}

export function AdminNavAccordion({ currentPath, userRole, onNavigate }: AdminNavAccordionProps) {
  const [search, setSearch] = useState("");
  const userRank = ROLE_RANK[userRole] ?? 1;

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

  const isSearching = search.trim().length > 0;
  const lowerSearch = search.trim().toLowerCase();

  return (
    <div>
      <div className="admin-nav-search">
        <Search size={14} className="admin-nav-search-icon" />
        <input
          type="text"
          className="admin-nav-search-input"
          placeholder="메뉴 / 기능 검색..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <nav className="admin-nav-accordion" aria-label="사이드바 메뉴">
        {NAV_GROUPS.filter((g) => userRank >= (ROLE_RANK[g.minRole] ?? 1)).map((group) => {
          const visibleItems = group.items
            .filter((item) => userRank >= (ROLE_RANK[item.minRole] ?? 1))
            .filter((item) => !isSearching || item.label.toLowerCase().includes(lowerSearch));

          if (visibleItems.length === 0) return null;

          const hasActive = visibleItems.some((i) => i.href === currentPath);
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
                  {visibleItems.map((item) => (
                    <button
                      key={item.href}
                      type="button"
                      className={cn("admin-shell-nav-item", currentPath === item.href && "is-active")}
                      onClick={() => onNavigate(item.href)}
                    >
                      <item.icon size={15} />
                      <span>{item.label}</span>
                      {item.live && <i>LIVE</i>}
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
