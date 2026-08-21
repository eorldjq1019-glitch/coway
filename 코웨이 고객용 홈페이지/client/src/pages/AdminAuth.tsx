import { useEffect, useState } from "react";
import { FirebaseError } from "firebase/app";
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from "firebase/auth";
import { LockKeyhole, LogIn, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { firebaseAuth } from "@/lib/firebase";
import { useLocation } from "wouter";
import "./AdminAuth.css";

function hasAdminClaim(user: User) {
  return user.getIdTokenResult(true).then(({ claims }) => Boolean(claims.admin === true || claims.role === "admin" || claims.role === "super_admin"));
}

function describeFirebaseAuthError(reason: unknown) {
  const code = reason instanceof FirebaseError ? reason.code : "unknown";
  const messages: Record<string, string> = {
    "auth/invalid-api-key": "Firebase Web API 키가 유효하지 않습니다. Firebase 프로젝트 설정의 Web API 키와 배포 환경 변수를 확인하세요.",
    "auth/api-key-not-valid": "Firebase API 키가 현재 프로젝트에서 사용할 수 없습니다. API 키 제한 또는 프로젝트 ID를 확인하세요.",
    "auth/operation-not-allowed": "Firebase Authentication에서 이메일/비밀번호 로그인이 아직 활성화되지 않았습니다.",
    "auth/invalid-credential": "이메일 또는 비밀번호가 올바르지 않습니다.",
    "auth/invalid-email": "이메일 주소 형식이 올바르지 않습니다.",
    "auth/user-disabled": "이 Firebase 계정은 비활성화되어 있습니다.",
    "auth/too-many-requests": "로그인 시도가 너무 많습니다. 잠시 후 다시 시도하세요.",
    "auth/network-request-failed": "Firebase 인증 서버에 연결하지 못했습니다. 네트워크와 도메인 설정을 확인하세요.",
  };
  return { code, message: messages[code] ?? `Firebase 인증 오류가 발생했습니다. (${code})` };
}

export function AdminLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [, setLocation] = useLocation();

  useEffect(() => {
    const existingUser = firebaseAuth.currentUser;
    if (!existingUser) return;
    hasAdminClaim(existingUser).then((allowed) => { if (allowed) setLocation("/admin"); }).catch(() => undefined);
  }, [setLocation]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setStatus("Firebase 인증 요청을 시작했습니다...");
    setLoading(true);
    try {
      const signInPromise = signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
      const credential = await Promise.race([signInPromise, new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error("AUTH_TIMEOUT")), 12000))]);
      setStatus("로그인 성공. 관리자 권한을 확인하고 있습니다...");
      if (!(await hasAdminClaim(credential.user))) {
        await signOut(firebaseAuth);
        throw new Error("ADMIN_CLAIM_REQUIRED");
      }
      setStatus("관리자 인증 완료. 운영 대시보드로 이동합니다...");
      window.setTimeout(() => setLocation("/admin"), 150);
    } catch (reason) {
        console.error("[AdminLogin] Firebase sign-in failed", reason);
        if (reason instanceof Error && reason.message === "ADMIN_CLAIM_REQUIRED") setError("로그인은 성공했지만 관리자 권한이 확인되지 않습니다. 계정에서 로그아웃한 뒤 다시 로그인하거나 Firebase custom claim을 확인하세요.");
        else if (reason instanceof Error && reason.message === "AUTH_TIMEOUT") setError("Firebase 응답이 12초 안에 도착하지 않았습니다. 네트워크·도메인·Firebase 설정을 확인하세요. 오류 코드: AUTH_TIMEOUT");
        else { const detail = describeFirebaseAuthError(reason); setError(`${detail.message} 오류 코드: ${detail.code}`); }
        setStatus(null);
    } finally {
      setLoading(false);
      if (!error) setStatus(null);
    }
  };

  return <main className="admin-auth-page"><section className="admin-auth-card"><div className="admin-auth-kicker"><ShieldCheck size={16} /> RENTAL OPERATIONS</div><h1>관리자 로그인</h1><p>승인된 운영자만 제품 카탈로그와 장면 구성을 관리할 수 있습니다.</p><form onSubmit={submit}><label>관리자 이메일<Input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required /></label><label>비밀번호<Input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>{status && <div className="admin-auth-status" role="status">{status}</div>}{error && <div className="admin-auth-error" role="alert">{error}</div>}<Button type="submit" disabled={loading} className="admin-auth-submit"><LogIn size={16} />{loading ? "확인 중..." : "관리자 공간으로 들어가기"}</Button></form><div className="admin-auth-security"><LockKeyhole size={14} /><span>Firebase ID Token과 관리자 권한을 확인한 뒤에만 접근이 허용됩니다.</span></div></section></main>;
}

export function AdminProtected({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<"loading" | "signed-out" | "denied" | "allowed">("loading");

  useEffect(() => onAuthStateChanged(firebaseAuth, async (user) => {
    if (!user) { setState("signed-out"); return; }
    try { setState((await hasAdminClaim(user)) ? "allowed" : "denied"); } catch { setState("denied"); }
  }), []);

  if (state === "loading") return <main className="admin-auth-page"><div className="admin-auth-loading">관리자 권한 확인 중...</div></main>;
  if (state === "signed-out") return <AdminLoginPage />;
  if (state === "denied") return <main className="admin-auth-page"><section className="admin-auth-card"><div className="admin-auth-kicker"><LockKeyhole size={16} /> ACCESS DENIED</div><h1>접근 권한이 없습니다.</h1><p>Firebase 관리자 custom claim이 있는 계정으로 로그인해 주세요.</p><Button onClick={() => signOut(firebaseAuth)}>다른 계정으로 로그인</Button></section></main>;
  return <>{children}</>;
}
