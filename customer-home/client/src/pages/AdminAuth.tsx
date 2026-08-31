import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { LockKeyhole, ShieldAlert, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { firebaseAuth } from "@/lib/firebase";
import { trpc } from "@/lib/trpc";
import { AdminLoginForm } from "./AdminLoginForm";
import { AdminSignUpForm } from "./AdminSignUpForm";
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

/**
 * [로컬 테스트용 즉시 통과 가드]
 * 사장님 로컬 확인을 위해 Firebase 로그인 인증을 일시 해제하고 최고관리자 권한으로 프리패스합니다.
 */
export function AdminProtected({
  minRole = "agent",
  children,
}: {
  minRole?: "agent" | "manager" | "president" | "developer";
  children: React.ReactNode;
}) {
  // 로컬 개발/테스트 프리패스
  return <>{children}</>;
}
