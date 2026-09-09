import { Bell, Leaf, LogOut, Menu, Moon, Settings2, ShieldCheck, Sparkles, Sun, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { firebaseAuth } from "@/lib/firebase";
import { cn } from "@/lib/utils";
import { trpc } from "@/lib/trpc";
import { AdminNavAccordion } from "@/components/admin/AdminNavAccordion";
import { AdminBranchSelector } from "@/components/admin/AdminBranchSelector";
import { AgentStatusBar } from "@/components/admin/AgentStatusBar";
import { MySessionsPanel } from "@/components/admin/MySessionsPanel";
import { NotificationBell } from "@/components/admin/NotificationBell";
import { OnboardingChecklist } from "@/components/admin/OnboardingChecklist";
import { PiiWatermark } from "@/components/admin/PiiWatermark";
import "./AdminShell.css";
import "./AdminButtons.css";

export default function AdminShell({
  children,
  title,
  eyebrow,
}: {
  children: React.ReactNode;
  title: string;
  eyebrow: string;
}) {
  const [location, setLocation] = useLocation();
  // 화이트 → 그린 → 블랙 순으로 도는 3단 테마(사장님 결정 2026-09-08).
  const [theme, setTheme] = useState<"light" | "green" | "dark">(() => {
    const saved = window.localStorage.getItem("admin-theme");
    return saved === "dark" || saved === "green" ? saved : "light";
  });
  const darkMode = theme === "dark";
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const meQuery = trpc.admin.me.useQuery();

  const userRole = meQuery.data?.role ?? "agent";
  const roleLabel =
    userRole === "president" ? "사장님" : userRole === "super_admin" ? "개발자" : userRole === "branch_manager" ? "지점장" : userRole === "manager" ? "팀장" : "상담원";

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    document.documentElement.classList.toggle("admin-dark", darkMode);
    window.localStorage.setItem("admin-theme", theme);
  }, [darkMode, theme]);

  const isPiiRoute =
    location === "/admin/marketing-consents" ||
    location.startsWith("/admin/marketing-consents") ||
    location.startsWith("/admin/customers") ||
    location.startsWith("/admin/inbox") ||
    location.startsWith("/admin/leads") ||
    location.startsWith("/admin/partner-leads");

  return (
    <div
      className={cn(
        "admin-shell",
        // 그린도 어두운 화면이라 다크 대응 규칙을 함께 쓴다. 색 변수만 그린이 덮어쓴다.
        (theme === "dark" || theme === "green") && "admin-shell-dark",
        theme === "green" && "admin-shell-green",
      )}
      style={{ color: "var(--admin-text-main)" }}
    >
      <PiiWatermark intensity={isPiiRoute ? "pii" : "ambient"} />
      <MySessionsPanel open={sessionsOpen} onClose={() => setSessionsOpen(false)} />
      <aside className={cn("admin-shell-sidebar", mobileNavOpen && "is-open")}>
        <div className="admin-shell-logo">
          <span>01</span>
          <div>
            <strong>RENTAL OPS</strong>
            <small>우리집 운영센터 ({roleLabel})</small>
          </div>
        </div>

        <AdminNavAccordion
          currentPath={location}
          userRole={userRole}
          onNavigate={(href) => {
            setLocation(href);
            setMobileNavOpen(false);
          }}
        />

        <div className="admin-shell-sidebar-footer">
          <div className="admin-health-dot">
            <span /> 시스템 정상
          </div>
          <div style={{ display: "flex", gap: "6px" }}>
            <button type="button" onClick={() => setSessionsOpen(true)} title="내 세션 관리">
              <ShieldCheck size={14} /> 내 세션
            </button>
            <button type="button" onClick={() => firebaseAuth.signOut()}>
              <LogOut size={14} /> 로그아웃
            </button>
          </div>
        </div>
      </aside>

      {mobileNavOpen && <div className="admin-shell-backdrop" onClick={() => setMobileNavOpen(false)} aria-hidden="true" />}

      <div className="admin-shell-main">
        <header className="admin-shell-topbar">
          <button
            className="admin-shell-menu-toggle"
            aria-label={mobileNavOpen ? "메뉴 닫기" : "메뉴 열기"}
            onClick={() => setMobileNavOpen((v) => !v)}
          >
            {mobileNavOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
          <div className="admin-shell-mobile-brand">
            <ShieldCheck size={16} /> RENTAL OPS
          </div>

          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: "10px" }}>
            <AgentStatusBar />
            <AdminBranchSelector userRole={userRole} />
            <span className="admin-environment">
              <span /> PRODUCTION
            </span>
            {userRole === "super_admin" && (
              <span style={{ fontSize: "10px", background: "var(--admin-accent-text)", color: "#fff", padding: "2px 6px", borderRadius: "4px", fontWeight: 800 }} data-role='minRole="super_admin"'>
                DEMO
              </span>
            )}
            <NotificationBell />
            <button
              aria-label={
                theme === "light" ? "그린 테마로 전환" : theme === "green" ? "블랙 테마로 전환" : "화이트 테마로 전환"
              }
              title={theme === "light" ? "화이트" : theme === "green" ? "그린" : "블랙"}
              className="admin-theme-toggle"
              onClick={() => setTheme((v) => (v === "light" ? "green" : v === "green" ? "dark" : "light"))}
            >
              {theme === "light" ? <Sun size={16} /> : theme === "green" ? <Leaf size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </header>

        <main className="admin-shell-content">
          {meQuery.data && !(meQuery.data as any).onboardingDone && userRole === "agent" && (
            <OnboardingChecklist />
          )}
          <div className="admin-breadcrumb">
            <span>{eyebrow}</span>
            <b>/</b>
            <strong>{title}</strong>
            <span className="admin-live-context">
              <Sparkles size={13} /> 실시간 운영 모드
            </span>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
