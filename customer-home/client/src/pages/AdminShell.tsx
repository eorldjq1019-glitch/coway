import { Bell, LogOut, Menu, Moon, Settings2, ShieldCheck, Sparkles, Sun, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { firebaseAuth } from "@/lib/firebase";
import { cn } from "@/lib/utils";
import { trpc } from "@/lib/trpc";
import { AdminNavAccordion } from "@/components/admin/AdminNavAccordion";
import { AdminBranchSelector } from "@/components/admin/AdminBranchSelector";
import "./AdminShell.css";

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
  const [darkMode, setDarkMode] = useState(() => window.localStorage.getItem("admin-theme") === "dark");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const meQuery = trpc.admin.me.useQuery();

  const userRole = meQuery.data?.role ?? "agent";
  const roleLabel =
    userRole === "president" ? "사장님" : userRole === "developer" ? "개발자" : userRole === "manager" ? "지점장" : "상담원";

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
          <button onClick={() => firebaseAuth.signOut()}>
            <LogOut size={14} /> 로그아웃
          </button>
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
            <AdminBranchSelector userRole={userRole} />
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
              <Sparkles size={13} /> 실시간 운영 모드
            </span>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
