import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { LockKeyhole, ShieldAlert, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { firebaseAuth } from "@/lib/firebase";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { AdminLoginForm } from "./AdminLoginForm";
import { AdminSignUpForm } from "./AdminSignUpForm";
import { PendingApprovalNotice } from "@/components/admin/PendingApprovalNotice";
import { MfaSetup } from "@/components/admin/MfaSetup";
import { MfaChallenge } from "@/components/admin/MfaChallenge";
import { ROLE_RANK, type UserRole } from "@shared/roles";
import { ADMIN_BASE } from "@/lib/adminPath";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { AdminLoadingScreen } from "@/components/admin/AdminLoadingScreen";
import { preloadAdminPages } from "@/lib/adminPreload";
import "./adminTokens.css";
import "./AdminAuth.css";

export function AdminLoginPage() {
  const { t } = useI18n();
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");

  return (
    <main className="admin-auth-page">
      <section className="admin-auth-card">
        <div className="admin-auth-kicker"><ShieldCheck size={16} /> RENTAL OPERATIONS</div>
        <h1>{authMode === "login" ? t("admin.auth.loginTitle") : t("admin.auth.signupTitle")}</h1>
        <p>
          {authMode === "login"
            ? t("admin.auth.loginDesc")
            : t("admin.auth.signupDesc")}
        </p>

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

function RoleGate({
  user,
  minRole = "agent",
  children,
}: {
  user: User;
  minRole?: "agent" | "manager" | "president" | "super_admin";
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const meQuery = trpc.auth.me.useQuery(undefined, {
    retry: 1,
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    preloadAdminPages();
  }, []);

  if (meQuery.isLoading) {
    return <AdminLoadingScreen />;
  }

  if (meQuery.isError) {
    if (meQuery.error.message?.includes("MFA_SETUP_REQUIRED")) {
      return (
        <main className="admin-auth-page">
          <div style={{ maxWidth: "420px", width: "100%", margin: "40px auto" }}>
            <MfaSetup onComplete={() => meQuery.refetch()} />
          </div>
        </main>
      );
    }
    return (
      <main className="admin-auth-page">
        <section className="admin-auth-card">
          <div className="admin-auth-kicker"><ShieldAlert size={16} /> AUTH ERROR</div>
          <h1>{t("admin.auth.authErrorTitle")}</h1>
          <p>{meQuery.error.message || t("admin.auth.authErrorDesc")}</p>
          <Button onClick={() => signOut(firebaseAuth)}>{t("admin.auth.logoutRetry")}</Button>
        </section>
      </main>
    );
  }

  const role = meQuery.data?.role ?? "pending";

  if (role === "pending" || role === "rejected") {
    return (
      <PendingApprovalNotice
        role={role}
        email={meQuery.data?.email ?? user.email}
        onLogout={() => signOut(firebaseAuth)}
      />
    );
  }

  const userRank = ROLE_RANK[role as UserRole] ?? 0;
  const requiredRank = ROLE_RANK[minRole as UserRole] ?? 0;

  const mfaSetupRequired = Boolean((meQuery.data as any)?.mfaSetupRequired);
  const mfaEnabled = Boolean((meQuery.data as any)?.mfaEnabled);
  const mfaVerified = Boolean((meQuery.data as any)?.mfaVerified);
  const mfaEnforced = (meQuery.data as any)?.mfaEnforced !== false;

  if (userRank >= ROLE_RANK.agent && mfaEnforced) {
    if (!mfaEnabled || mfaSetupRequired) {
      return (
        <main className="admin-auth-page">
          <div style={{ maxWidth: "420px", width: "100%", margin: "40px auto" }}>
            <MfaSetup onComplete={() => meQuery.refetch()} />
          </div>
        </main>
      );
    }
    if (!mfaVerified) {
      return (
        <main className="admin-auth-page">
          <div style={{ maxWidth: "420px", width: "100%", margin: "40px auto" }}>
            <MfaChallenge onSuccess={() => meQuery.refetch()} onLogout={() => signOut(firebaseAuth)} />
          </div>
        </main>
      );
    }
  }

  if (userRank >= requiredRank) {
    return <>{children}</>;
  }

  const targetLabel = minRole === "president" ? t("admin.auth.rolePresident") : minRole === "manager" ? t("admin.auth.roleManager") : t("admin.auth.roleAdmin");

  return (
    <main className="admin-auth-page">
      <section className="admin-auth-card">
        <div className="admin-auth-kicker"><LockKeyhole size={16} /> {ADMIN_STATE_TEXT.insufficientPermissions}</div>
        <h1>{t("admin.auth.insufficientTitle")}</h1>
        <p>{t("admin.auth.insufficientDesc", { targetLabel, role })}</p>
        <div style={{ marginTop: "16px" }}>
          <Button onClick={() => (window.location.href = ADMIN_BASE)}>{t("admin.auth.backToDashboard")}</Button>
        </div>
      </section>
    </main>
  );
}

let lastAuthUser: User | null | undefined = undefined;

export function AdminProtected({
  minRole = "agent",
  children,
}: {
  minRole?: "agent" | "manager" | "president" | "super_admin";
  children: React.ReactNode;
}) {
  const [user, setUser] = useState<User | null>(lastAuthUser ?? null);
  const [loading, setLoading] = useState(lastAuthUser === undefined);

  useEffect(() => {
    return onAuthStateChanged(firebaseAuth, (currentUser) => {
      lastAuthUser = currentUser;
      setUser(currentUser);
      setLoading(false);
    });
  }, []);

  if (loading) return <AdminLoadingScreen />;
  if (!user) return <AdminLoginPage />;

  return <RoleGate user={user} minRole={minRole}>{children}</RoleGate>;
}
