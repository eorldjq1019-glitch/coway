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
import "./AdminAuth.css";

export function AdminLoginPage() {
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");

  return (
    <main className="admin-auth-page">
      <section className="admin-auth-card">
        <div className="admin-auth-kicker"><ShieldCheck size={16} /> RENTAL OPERATIONS</div>
        <h1>{authMode === "login" ? "관리자 로그인" : "관리자 계정 신청"}</h1>
        <p>
          {authMode === "login"
            ? "승인된 운영자만 제품 카탈로그와 장면 구성을 관리할 수 있습니다."
            : "새로운 운영자 계정을 등록하면 최고관리자 승인 후 대시보드를 이용할 수 있습니다."}
        </p>

        <div className="admin-auth-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={authMode === "login"}
            className={`admin-auth-tab ${authMode === "login" ? "active" : ""}`}
            onClick={() => setAuthMode("login")}
          >
            기존 관리자 로그인
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={authMode === "signup"}
            className={`admin-auth-tab ${authMode === "signup" ? "active" : ""}`}
            onClick={() => setAuthMode("signup")}
          >
            신규 계정 신청
          </button>
        </div>

        {authMode === "login" ? <AdminLoginForm /> : <AdminSignUpForm />}

        <div className="admin-auth-security">
          <LockKeyhole size={14} />
          <span>Firebase 인증 및 최고관리자 승인 권한을 확인한 뒤에만 접근이 허용됩니다.</span>
        </div>
      </section>
    </main>
  );
}

const ROLE_RANK: Record<string, number> = {
  developer: 4,
  super_admin: 4,
  president: 3,
  manager: 2,
  agent: 1,
  pending: 0,
  rejected: 0,
};

function RoleGate({
  user,
  minRole = "agent",
  children,
}: {
  user: User;
  minRole?: "agent" | "manager" | "president" | "developer";
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const meQuery = trpc.auth.me.useQuery(undefined, {
    retry: 1,
    refetchOnWindowFocus: true,
  });

  if (meQuery.isLoading) {
    return <main className="admin-auth-page"><div className="admin-auth-loading">관리자 권한 확인 중...</div></main>;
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
          <h1>권한 확인 실패</h1>
          <p>{meQuery.error.message || "서버로부터 권한 정보를 불러오지 못했습니다."}</p>
          <Button onClick={() => signOut(firebaseAuth)}>로그아웃 / 다시 시도</Button>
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

  const userRank = ROLE_RANK[role] ?? 0;
  const requiredRank = ROLE_RANK[minRole] ?? 1;

  const mfaSetupRequired = Boolean((meQuery.data as any)?.mfaSetupRequired);
  const mfaEnabled = Boolean((meQuery.data as any)?.mfaEnabled);
  const mfaVerified = Boolean((meQuery.data as any)?.mfaVerified);

  if (userRank >= 2) {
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

  const targetLabel = minRole === "president" ? "사장님(대표)" : minRole === "manager" ? "지점장/팀장" : "관리자";

  return (
    <main className="admin-auth-page">
      <section className="admin-auth-card">
        <div className="admin-auth-kicker"><LockKeyhole size={16} /> INSUFFICIENT PERMISSIONS</div>
        <h1>상위 관리자 전용 메뉴입니다</h1>
        <p>이 메뉴는 {targetLabel} 이상의 권한이 필요합니다. (현재 직책: {role})</p>
        <div style={{ marginTop: "16px" }}>
          <Button onClick={() => (window.location.href = "/admin")}>대시보드로 돌아가기</Button>
        </div>
      </section>
    </main>
  );
}

export function AdminProtected({
  minRole = "agent",
  children,
}: {
  minRole?: "agent" | "manager" | "president" | "developer";
  children: React.ReactNode;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(firebaseAuth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
  }, []);

  if (loading) {
    return <main className="admin-auth-page"><div className="admin-auth-loading">관리자 로그인 확인 중...</div></main>;
  }

  if (!user) {
    return <AdminLoginPage />;
  }

  return <RoleGate user={user} minRole={minRole}>{children}</RoleGate>;
}
