import { Bell, Boxes, ClipboardList, FileImage, KeyRound, LayoutDashboard, LogOut, Package, Search, Settings2, ShieldCheck, Sparkles, Tags, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { Moon, Sun, Timer } from "lucide-react";
import { useLocation } from "wouter";
import { firebaseAuth } from "@/lib/firebase";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import "./AdminShell.css";

const items = [
  { href: "/admin", label: "운영 대시보드", icon: LayoutDashboard },
  { href: "/admin/products", label: "제품 관리", icon: Package },
  { href: "/admin/scenes", label: "장면·제품 편집", icon: Boxes },
  { href: "/admin/assets", label: "이미지 자산", icon: FileImage },
  { href: "/admin/tags", label: "태그 사전", icon: Tags },
  { href: "/admin/audit", label: "감사 로그", icon: ClipboardList },
  { href: "/admin/approvals", label: "관리자 승인", icon: ShieldCheck },
  { href: "/admin/operations", label: "예약·태그 운영", icon: Timer },
  { href: "/admin/customers", label: "상담 고객 DB", icon: UserRound },
  { href: "/admin/growth", label: "성장 운영", icon: Sparkles },
  { href: "/admin/enterprise", label: "엔터프라이즈 센터", icon: KeyRound },
];

export default function AdminShell({ children, title, eyebrow }: { children: React.ReactNode; title: string; eyebrow: string }) {
  const [location, setLocation] = useLocation();
  const [darkMode, setDarkMode] = useState(() => window.localStorage.getItem("admin-theme") === "dark");
  useEffect(() => { document.documentElement.classList.toggle("admin-dark", darkMode); window.localStorage.setItem("admin-theme", darkMode ? "dark" : "light"); }, [darkMode]);
  return <div className={cn("admin-shell", darkMode && "admin-shell-dark")}><aside className="admin-shell-sidebar"><div className="admin-shell-logo"><span>01</span><div><strong>RENTAL OPS</strong><small>우리집 운영센터</small></div></div><nav className="admin-shell-nav" aria-label="관리자 메뉴"><span className="admin-shell-nav-label">WORKSPACE</span>{items.map((item) => <button key={item.href} className={cn("admin-shell-nav-item", location === item.href && "is-active")} onClick={() => setLocation(item.href)}><item.icon size={16} /><span>{item.label}</span>{item.href === "/admin" && <i>LIVE</i>}</button>)}</nav><div className="admin-shell-sidebar-footer"><div className="admin-health-dot"><span /> 모든 시스템 정상</div><button onClick={() => firebaseAuth.signOut()}><LogOut size={14} /> 로그아웃</button></div></aside><div className="admin-shell-main"><header className="admin-shell-topbar"><div className="admin-shell-mobile-brand"><ShieldCheck size={16} /> RENTAL OPS</div><div className="admin-shell-search"><Search size={15} /><Input placeholder="제품, 장면, 자산 검색" aria-label="관리자 전역 검색" /></div><div className="admin-shell-top-actions"><span className="admin-environment"><span /> PRODUCTION</span><button aria-label="운영 알림 열기" onClick={() => setLocation("/admin/operations")}><Bell size={16} /><i /></button><button aria-label={darkMode ? "라이트 모드로 전환" : "다크 모드로 전환"} className="admin-theme-toggle" onClick={() => setDarkMode((value) => !value)}>{darkMode ? <Sun size={16} /> : <Moon size={16} />}</button><button aria-label="엔터프라이즈 설정 열기" onClick={() => setLocation("/admin/enterprise")}><Settings2 size={16} /></button></div></header><main className="admin-shell-content"><div className="admin-breadcrumb"><span>{eyebrow}</span><b>/</b><strong>{title}</strong><span className="admin-live-context"><Sparkles size={13} /> 변경사항은 초안으로 저장됩니다.</span></div>{children}</main></div></div>;
}
