import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Boxes,
  ClipboardList,
  FileImage,
  KeyRound,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Moon,
  Package,
  Search,
  Settings2,
  ShieldCheck,
  Sliders,
  Sparkles,
  Sun,
  Tags,
  Timer,
  UserCheck,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { firebaseAuth } from "@/lib/firebase";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { trpc } from "@/lib/trpc";
import "./AdminShell.css";

const ROLE_RANK: Record<string, number> = {
  developer: 4,
  super_admin: 4,
  president: 3,
  manager: 2,
  agent: 1,
};

const homeItems = [
  { href: "/admin", label: "운영 대시보드", icon: LayoutDashboard, minRole: "agent" },
  { href: "/admin/products", label: "제품 관리", icon: Package, minRole: "manager" },
  { href: "/admin/scenes", label: "장면·제품 편집", icon: Boxes, minRole: "manager" },
  { href: "/admin/assets", label: "이미지 자산", icon: FileImage, minRole: "manager" },
  { href: "/admin/tags", label: "태그 사전", icon: Tags, minRole: "manager" },
  { href: "/admin/audit", label: "감사 로그", icon: ClipboardList, minRole: "president" },
  { href: "/admin/approvals", label: "관리자 승인", icon: ShieldCheck, minRole: "president" },
  { href: "/admin/operations", label: "예약·태그 운영", icon: Timer, minRole: "manager" },
  { href: "/admin/customers", label: "상담 고객 DB", icon: UserRound, minRole: "agent" },
  { href: "/admin/growth", label: "성장 운영", icon: Sparkles, minRole: "manager" },
  { href: "/admin/enterprise", label: "엔터프라이즈 센터", icon: KeyRound, minRole: "president" },
];

const partnerItems = [
  { href: "/admin/partner-leads", label: "파트너스 리드", icon: UserCheck, minRole: "agent" },
  { href: "/admin/partner-referrals", label: "추천인 실적", icon: Award, minRole: "agent" },
  { href: "/admin/partner-content", label: "파트너스 콘텐츠", icon: BookOpen, minRole: "manager" },
  { href: "/admin/partner-frontend", label: "프론트엔드 편집", icon: LayoutTemplate, minRole: "president" },
  { href: "/admin/partner-campaigns", label: "파트너스 캠페인", icon: Megaphone, minRole: "manager" },
  { href: "/admin/partner-messages", label: "자동 발송 준비", icon: MessageSquare, minRole: "manager" },
  { href: "/admin/partner-analytics", label: "파트너스 분석", icon: BarChart3, minRole: "manager" },
  { href: "/admin/partner-settings", label: "파트너스 설정", icon: Sliders, minRole: "president" },
];

export default function AdminShell({ children, title, eyebrow }: { children: React.ReactNode; title: string; eyebrow: string }) {
  const [location, setLocation] = useLocation();
  const [darkMode, setDarkMode] = useState(() => window.localStorage.getItem("admin-theme") === "dark");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const meQuery = trpc.admin.me.useQuery();

  const userRole = meQuery.data?.role ?? "agent";
  const userRank = ROLE_RANK[userRole] ?? 1;

  const visibleHomeItems = homeItems.filter(item => userRank >= (ROLE_RANK[item.minRole] ?? 1));
  const visiblePartnerItems = partnerItems.filter(item => userRank >= (ROLE_RANK[item.minRole] ?? 1));

  useEffect(() => {
    document.documentElement.classList.toggle("admin-dark", darkMode);
    window.localStorage.setItem("admin-theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  return (
    <div className={cn("admin-shell", darkMode && "admin-shell-dark")}>
      <aside className={cn("admin-shell-sidebar", mobileNavOpen && "is-open")}>
        <div className="admin-shell-logo">
          <span>01</span>
          <div>
            <strong>RENTAL OPS</strong>
            <small>우리집 운영센터 ({userRole === "president" ? "사장님" : userRole === "manager" ? "지점장" : "상담원"})</small>
          </div>
        </div>
        <nav className="admin-shell-nav" aria-label="관리자 메뉴">
          <span className="admin-shell-nav-label">WORKSPACE</span>
          {visibleHomeItems.map((item) => (
            <button
              key={item.href}
              className={cn("admin-shell-nav-item", location === item.href && "is-active")}
              onClick={() => { setLocation(item.href); setMobileNavOpen(false); }}
            >
              <item.icon size={16} />
              <span>{item.label}</span>
              {item.href === "/admin" && <i>LIVE</i>}
            </button>
          ))}
          {visiblePartnerItems.length > 0 && (
            <>
              <span className="admin-shell-nav-label" style={{ marginTop: "16px" }}>파트너스 관리</span>
              {visiblePartnerItems.map((item) => (
                <button
                  key={item.href}
                  className={cn("admin-shell-nav-item", location === item.href && "is-active")}
                  onClick={() => { setLocation(item.href); setMobileNavOpen(false); }}
                >
                  <item.icon size={16} />
                  <span>{item.label}</span>
                </button>
              ))}
            </>
          )}
        </nav>
        <div className="admin-shell-sidebar-footer">
          <div className="admin-health-dot">
            <span /> 모든 시스템 정상
          </div>
          <button onClick={() => firebaseAuth.signOut()}>
            <LogOut size={14} /> 로그아웃
          </button>
        </div>
      </aside>
      {mobileNavOpen && <div className="admin-shell-backdrop" onClick={() => setMobileNavOpen(false)} aria-hidden="true" />}
      <div className="admin-shell-main">
        <header className="admin-shell-topbar">
          <button className="admin-shell-menu-toggle" aria-label={mobileNavOpen ? "메뉴 닫기" : "메뉴 열기"} onClick={() => setMobileNavOpen((v) => !v)}>
            {mobileNavOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
          <div className="admin-shell-mobile-brand">
            <ShieldCheck size={16} /> RENTAL OPS
          </div>
          <div className="admin-shell-search">
            <Search size={15} />
            <Input placeholder="제품, 장면, 자산 검색" aria-label="관리자 전역 검색" />
          </div>
          <div className="admin-shell-top-actions">
            <span className="admin-environment">
              <span /> PRODUCTION
            </span>
            <button aria-label="운영 알림 열기" onClick={() => setLocation("/admin/operations")}>
              <Bell size={16} />
              <i />
            </button>
            <button
              aria-label={darkMode ? "라이트 모드로 전환" : "다크 모드로 전환"}
              className="admin-theme-toggle"
              onClick={() => setDarkMode((value) => !value)}
            >
              {darkMode ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button aria-label="엔터프라이즈 설정 열기" onClick={() => setLocation("/admin/enterprise")}>
              <Settings2 size={16} />
            </button>
          </div>
        </header>
        <main className="admin-shell-content">
          <div className="admin-breadcrumb">
            <span>{eyebrow}</span>
            <b>/</b>
            <strong>{title}</strong>
            <span className="admin-live-context">
              <Sparkles size={13} /> 변경사항은 초안으로 저장됩니다.
            </span>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
