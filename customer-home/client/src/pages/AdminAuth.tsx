import { useState, useEffect } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { useQueryClient } from "@tanstack/react-query";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import { firebaseAuth } from "@/lib/firebase";
import { AdminLoadingScreen } from "@/components/admin/AdminLoadingScreen";
import { preloadAdminPages } from "@/lib/adminPreload";
import { useI18n } from "@/lib/i18n/useI18n";
import { AdminLoginForm } from "./AdminLoginForm";
import { AdminSignUpForm } from "./AdminSignUpForm";
import { AdminReloginBanner, useReloginNotice } from "@/components/admin/SessionExpiredNotice";
import { RoleGate, type MinRole } from "./AdminRoleGate";
import type { MenuId } from "@shared/roleMenuPerms";
import "./adminTokens.css";
import "./AdminAuth.css";

export { RoleGate, type MinRole } from "./AdminRoleGate";

export function AdminLoginPage() {
  const { t } = useI18n();
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [showNotice, dismissNotice] = useReloginNotice();

  return (
    <main className="admin-auth-page">
      <section className="admin-auth-card">
        {showNotice && <AdminReloginBanner onClose={dismissNotice} />}
        <div className="admin-auth-kicker"><ShieldCheck size={16} /> RENTAL OPERATIONS</div>
        <h1>{authMode === "login" ? t("admin.auth.loginTitle") : t("admin.auth.signupTitle")}</h1>
        <p>{authMode === "login" ? t("admin.auth.loginDesc") : t("admin.auth.signupDesc")}</p>

        <div className="admin-auth-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={authMode === "login"}
            className={`admin-auth-tab ${authMode === "login" ? "active" : ""}`}
            onClick={() => setAuthMode("login")}
          >
            {t("admin.auth.loginTab")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={authMode === "signup"}
            className={`admin-auth-tab ${authMode === "signup" ? "active" : ""}`}
            onClick={() => setAuthMode("signup")}
          >
            {t("admin.auth.signupTab")}
          </button>
        </div>

        {authMode === "login" ? <AdminLoginForm /> : <AdminSignUpForm />}

        <div className="admin-auth-security">
          <LockKeyhole size={14} />
          <span>{t("admin.auth.securityNotice")}</span>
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
    preloadAdminPages();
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
