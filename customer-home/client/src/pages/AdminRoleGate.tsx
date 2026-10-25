import React, { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { type User, onAuthStateChanged, signOut } from "firebase/auth";
import { LockKeyhole, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/useI18n";
import { trpc } from "@/lib/trpc";
import { ROLE_RANK, type UserRole } from "@shared/roles";
import { getRoleLabel } from "@shared/roleLabels";
import { MENU_DEFAULT_MIN_ROLE, type MenuId } from "@shared/roleMenuPerms";
import { firebaseAuth } from "@/lib/firebase";
import { ADMIN_BASE, adminPath } from "@/lib/adminPath";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { preloadAdminPages } from "@/lib/adminPreload";
import { AdminLoadingScreen } from "@/components/admin/AdminLoadingScreen";
import { PendingApprovalNotice } from "@/components/admin/PendingApprovalNotice";
import { renderMfaCard, SessionExpiredNotice, useSessionExpiredSignOut } from "@/components/admin/SessionExpiredNotice";
import { MfaSetup } from "@/components/admin/MfaSetup";
import { MfaChallenge } from "@/components/admin/MfaChallenge";
import { resolveAdminTheme } from "./adminTheme.logic";
import { AdminLoginPage } from "./AdminAuth";

export type MinRole = "agent" | "manager" | "president" | "super_admin";

export interface RoleGateProps {
  user: User;
  minRole?: MinRole;
  menuId?: MenuId | string;
  children: React.ReactNode;
}

export function RoleGate({
  user,
  minRole,
  menuId,
  children,
}: RoleGateProps) {
  const { t } = useI18n();
  const meQuery = trpc.auth.me.useQuery(undefined, {
    retry: 1,
    refetchOnWindowFocus: true,
    refetchOnMount: "always",
  });

  useEffect(() => {
    preloadAdminPages();
  }, []);

  useSessionExpiredSignOut(meQuery.data?.authState === "session_expired");

  const [dark] = useState(() => {
    try {
      return resolveAdminTheme(window.localStorage.getItem("admin-theme")) === "dark";
    } catch {
      return false;
    }
  });
  const authPageClass = dark ? "admin-auth-page admin-shell admin-shell-dark" : "admin-auth-page";

  if (meQuery.isLoading) {
    return <AdminLoadingScreen />;
  }

  if (meQuery.isError) {
    if (meQuery.error.message?.includes("MFA_SETUP_REQUIRED")) {
      return renderMfaCard(<MfaSetup onComplete={() => meQuery.refetch()} />);
    }
    return (
      <main className={authPageClass}>
        <section className="admin-auth-card">
          <div className="admin-auth-kicker"><ShieldAlert size={16} /> AUTH ERROR</div>
          <h1>{t("admin.auth.authErrorTitle")}</h1>
          <p>{meQuery.error.message || t("admin.auth.authErrorDesc")}</p>
          <Button onClick={() => signOut(firebaseAuth)}>{t("admin.auth.logoutRetry")}</Button>
        </section>
      </main>
    );
  }

  if (meQuery.data?.authState === "session_expired") {
    return <SessionExpiredNotice />;
  }

  if (!meQuery.data || !meQuery.data.role) {
    return <AdminLoginPage />;
  }

  const role = meQuery.data.role;

  if (role === "pending" || role === "rejected") {
    return (
      <PendingApprovalNotice
        role={role}
        email={meQuery.data.email ?? user.email}
        onLogout={() => signOut(firebaseAuth)}
      />
    );
  }

  const userRank = ROLE_RANK[role as UserRole] ?? 0;
  const effectiveMinRole = minRole ?? (menuId ? (MENU_DEFAULT_MIN_ROLE[menuId as MenuId] ?? "agent") : "agent");
  const requiredRank = minRole ? (ROLE_RANK[minRole as UserRole] ?? 0) : 0;
  const me = (meQuery.data ?? {}) as any;
  const mfaSetupRequired = Boolean(me.mfaSetupRequired);
  const mfaEnabled = Boolean(me.mfaEnabled);
  const mfaVerified = Boolean(me.mfaVerified);
  const mfaEnforced = me.mfaEnforced !== false;

  if (userRank >= ROLE_RANK.agent && mfaEnforced) {
    if (!mfaEnabled || mfaSetupRequired) {
      return renderMfaCard(<MfaSetup onComplete={() => meQuery.refetch()} />);
    }
    if (!mfaVerified) {
      return renderMfaCard(<MfaChallenge onSuccess={() => meQuery.refetch()} onLogout={() => signOut(firebaseAuth)} />);
    }
  }

  let isAllowed = false;
  if (menuId) {
    if (me.menuGrants && typeof me.menuGrants === "object") {
      const menuAllowed = me.menuGrants[menuId] === true;
      const rankAllowed = minRole ? userRank >= requiredRank : true;
      isAllowed = menuAllowed && rankAllowed;
    } else {
      const dfltMinRole = MENU_DEFAULT_MIN_ROLE[menuId as MenuId] ?? "president";
      const dfltRank = ROLE_RANK[dfltMinRole as UserRole] ?? 0;
      const rankAllowed = minRole ? userRank >= requiredRank : true;
      isAllowed = userRank >= dfltRank && rankAllowed;
    }
  } else {
    isAllowed = userRank >= requiredRank;
  }

  if (isAllowed) {
    return <>{children}</>;
  }

  const targetLabel = effectiveMinRole === "president" ? t("admin.auth.rolePresident") : effectiveMinRole === "manager" ? t("admin.auth.roleManager") : t("admin.auth.roleAdmin");
  const roleLabel = getRoleLabel(role);

  return (
    <main className={authPageClass}>
      <section className="admin-auth-card">
        <div className="admin-auth-kicker"><LockKeyhole size={16} /> {ADMIN_STATE_TEXT.insufficientPermissions}</div>
        <h1>{t("admin.auth.insufficientTitle")}</h1>
        <p>{t("admin.auth.insufficientDesc", { targetLabel, role: roleLabel })}</p>
        <div style={{ marginTop: "16px", display: "flex", gap: "8px", justifyContent: "center", flexWrap: "wrap" }}>
          <Button onClick={() => (window.location.href = ADMIN_BASE)}>{t("admin.auth.backToDashboard")}</Button>
          <Button variant="outline" onClick={() => (window.location.href = adminPath("/inbox"))}>내 상담 목록으로 이동</Button>
        </div>
      </section>
    </main>
  );
}

let lastAuthUser: User | null | undefined = undefined;

export function AdminProtected({
  minRole,
  menuId,
  children,
}: {
  minRole?: MinRole;
  menuId?: MenuId | string;
  children: React.ReactNode;
}) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(lastAuthUser ?? null);
  const [loading, setLoading] = useState(lastAuthUser === undefined);

  useEffect(() => {
    return onAuthStateChanged(firebaseAuth, (currentUser) => {
      const prevUid = lastAuthUser?.uid ?? null;
      const nextUid = currentUser?.uid ?? null;
      if (lastAuthUser !== undefined && prevUid !== nextUid) {
        queryClient.clear();
      }
      lastAuthUser = currentUser;
      setUser(currentUser);
      setLoading(false);
    });
  }, [queryClient]);

  if (loading) return <AdminLoadingScreen />;
  if (!user) return <AdminLoginPage />;

  return <RoleGate user={user} minRole={minRole} menuId={menuId}>{children}</RoleGate>;
}
