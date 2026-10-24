import { Bell, LogOut, Menu, Moon, Settings2, ShieldCheck, Sun, X } from "lucide-react";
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
import { AdminHelpButton } from "@/components/admin/AdminHelpButton";
import { AdminIdleBanner } from "@/components/admin/AdminIdleBanner";
import { useAdminIdle } from "@/lib/adminIdle";
import { adminPath } from "@/lib/adminPath";
import { resolveAdminTheme, nextAdminTheme, AdminTheme } from "./adminTheme.logic";
import "./adminTokens.css";
import "./AdminShell.css";
import "./AdminButtons.css";

export default function AdminShell({
  children,
  title,
  eyebrow,
}: {
  children: React.ReactNode;
  title: string;
  eyebrow?: string;
}) {
  const [location, setLocation] = useLocation();
  const [theme, setTheme] = useState<AdminTheme>(() => {
    return resolveAdminTheme(window.localStorage.getItem("admin-theme"));
  });
  const darkMode = theme === "dark";
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const meQuery = trpc.admin.me.useQuery();
  const utils = trpc.useUtils();
  const { isIdle, resetIdle } = useAdminIdle({
    onWake: () => {
      utils.invalidate();
    },
  });

  const userRole = meQuery.data?.role ?? "agent";
  const roleLabel = !meQuery.data
    ? "확인 중"
    : userRole === "president"
      ? "사장님"
      : userRole === "super_admin"
        ? "개발자"
        : userRole === "branch_manager"
          ? "지점장"
          : userRole === "manager"
            ? "팀장"
            : "상담원";

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    document.documentElement.classList.toggle("admin-dark", darkMode);
    window.localStorage.setItem("admin-theme", theme);
  }, [darkMode, theme]);

  const isPiiRoute =
    location === adminPath("/marketing-consents") ||
    location.startsWith(adminPath("/marketing-consents")) ||
    location.startsWith(adminPath("/customers")) ||
    location.startsWith(adminPath("/inbox")) ||
    location.startsWith(adminPath("/leads")) ||
    location.startsWith(adminPath("/partner-leads"));

  return (
    <div
      className={cn(
        "admin-shell",
        theme === "dark" && "admin-shell-dark",
      )}
      style={{ color: "var(--admin-text-main)" }}
    >
      <PiiWatermark intensity={isPiiRoute ? "pii" : "ambient"} />
      <MySessionsPanel open={sessionsOpen} onClose={() => setSessionsOpen(false)} />
      <aside className={cn("admin-shell-sidebar", mobileNavOpen && "is-open")}>
        <div className="admin-shell-logo">
          <span>01</span>
          <div>
            <strong>코웨이</strong>
            <small>우리집 운영센터 ({roleLabel})</small>
          </div>
        </div>

        <AdminNavAccordion
          menuGrants={meQuery.data?.menuGrants}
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
            <ShieldCheck size={16} /> 코웨이
          </div>

          <div className="admin-shell-topbar-actions">
            <AgentStatusBar />
            <AdminBranchSelector userRole={userRole} />
            <NotificationBell />
            <button
              aria-label={theme === "light" ? "블랙 테마로 전환" : "화이트 테마로 전환"}
              title={theme === "light" ? "화이트" : "블랙"}
              className="admin-theme-toggle"
              onClick={() => setTheme((v) => nextAdminTheme(v))}
            >
              {theme === "light" ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </header>

        <main className="admin-shell-content">
          {isIdle && <AdminIdleBanner onResume={resetIdle} />}
          {meQuery.data && !(meQuery.data as any).onboardingDone && userRole === "agent" && location === adminPath("/") && (
            <OnboardingChecklist />
          )}
          <div className="admin-breadcrumb flex items-center gap-2">
            <strong>{title}</strong>
            <AdminHelpButton />
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
