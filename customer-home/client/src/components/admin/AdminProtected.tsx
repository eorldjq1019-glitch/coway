import React, { useState, useEffect } from "react";
import { Link } from "wouter";
import { LockKeyhole, ArrowLeft } from "lucide-react";
import { firebaseAuth } from "@/lib/firebase";
import { onAuthStateChanged, type User } from "firebase/auth";
import { trpc } from "@/lib/trpc";
import { ROLE_RANK, type UserRole } from "@shared/roles";

export interface AdminProtectedProps {
  minRole?: "agent" | "manager" | "branch_manager" | "president" | "super_admin";
  children: React.ReactNode;
}

export function AdminForbiddenNotice({ minRole = "manager" }: { minRole?: string }) {
  const roleLabels: Record<string, string> = {
    agent: "상담원(agent)",
    manager: "팀장(manager)",
    branch_manager: "지점장(branch_manager)",
    president: "사장님/대표(president)",
    super_admin: "개발자(super_admin)",
  };
  const targetLabel = roleLabels[minRole] || minRole;

  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
      <section className="w-full max-w-md rounded-2xl border border-rose-500/20 bg-slate-900/90 p-8 shadow-2xl backdrop-blur-xl">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-400">
          <LockKeyhole className="h-7 w-7" />
        </div>
        <h1 className="text-xl font-bold text-slate-100">권한이 없습니다</h1>
        <p className="mt-2 text-sm text-slate-400">
          이 메뉴는 상위 관리자 전용입니다.
        </p>
        <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-300">
          필요한 권한: <strong className="text-rose-400">{targetLabel}</strong>
        </div>
        <div className="mt-6 flex justify-center">
          <Link
            href="/admin"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-5 py-2.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            홈으로 이동
          </Link>
        </div>
      </section>
    </main>
  );
}

export function AdminProtected({ minRole = "agent", children }: AdminProtectedProps) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(firebaseAuth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
  }, []);

  const meQuery = trpc.admin.me.useQuery(undefined, {
    enabled: Boolean(user),
  });

  if (loading || (user && meQuery.isLoading)) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center p-6">
        <div className="text-xs font-semibold text-slate-400">권한 확인 중...</div>
      </main>
    );
  }

  if (!user) {
    return <AdminForbiddenNotice minRole={minRole} />;
  }

  const role = meQuery.data?.role ?? "pending";
  const userRank = ROLE_RANK[role as UserRole] ?? 0;
  const requiredRank = ROLE_RANK[minRole as UserRole] ?? 0;

  if (userRank < requiredRank) {
    return <AdminForbiddenNotice minRole={minRole} />;
  }

  return <>{children}</>;
}

export default AdminProtected;
