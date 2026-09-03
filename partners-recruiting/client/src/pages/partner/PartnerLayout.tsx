import React from "react";
import { Link, useLocation } from "wouter";
import { Home, Users, FileText, ArrowLeft, ShieldCheck, DollarSign } from "lucide-react";

export interface PartnerLayoutProps {
  token: string;
  children: React.ReactNode;
}

export const PartnerLayout: React.FC<PartnerLayoutProps> = ({ token, children }) => {
  const [location] = useLocation();

  const navItems = [
    { href: `/partner/p/${token}`, label: "포털 홈", icon: Home },
    { href: `/partner/p/${token}/inbox`, label: "유입 고객", icon: Users },
    { href: `/partner/p/${token}/docs`, label: "정산 서류", icon: FileText },
    { href: `/partner/p/${token}/settlement`, label: "수수료 정산", icon: DollarSign },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-900/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <Link href="/" className="text-slate-400 hover:text-white transition">
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="h-5 w-5 text-cyan-400" />
              <span className="font-bold text-white text-sm tracking-wide">
                COWAY PARTNERS PORTAL
              </span>
            </div>
          </div>

          <nav className="flex items-center gap-1 bg-slate-950/80 p-1 rounded-xl border border-slate-800">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    isActive
                      ? "bg-cyan-600 text-white shadow-sm"
                      : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        {children}
      </main>
    </div>
  );
};
export default PartnerLayout;
