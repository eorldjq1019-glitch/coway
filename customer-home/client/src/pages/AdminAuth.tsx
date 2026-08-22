import { useEffect, useState } from "react";
import { FirebaseError } from "firebase/app";
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from "firebase/auth";
import { LockKeyhole, LogIn, ShieldAlert, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { firebaseAuth } from "@/lib/firebase";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import "./AdminAuth.css";

function describeFirebaseAuthError(reason: unknown) {
  const code = reason instanceof FirebaseError ? reason.code : "unknown";
  const messages: Record<string, string> = {
    "auth/invalid-api-key": "Firebase Web API 키가 유효하지 않습니다. 환경 변수를 확인하세요.",
    "auth/api-key-not-valid": "Firebase API 키가 현재 프로젝트에서 사용할 수 없습니다.",
    "auth/operation-not-allowed": "Firebase Authentication에서 이메일/비밀번호 로그인이 활성화되지 않았습니다.",
    "auth/invalid-credential": "이메일 또는 비밀번호가 올바르지 않습니다.",
    "auth/invalid-email": "이메일 주소 형식이 올바르지 않습니다.",
    "auth/user-disabled": "이 Firebase 계정은 비활성화되어 있습니다.",
    "auth/too-many-requests": "로그인 시도가 너무 많습니다. 잠시 후 다시 시도하세요.",
    "auth/network-request-failed": "Firebase 인증 서버에 연결하지 못했습니다. 네트워크 설정을 확인하세요.",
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

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setStatus("Firebase 인증 요청을 시작했습니다...");
    setLoading(true);
    try {
      const signInPromise = signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
      await Promise.race([
        signInPromise,
        new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error("AUTH_TIMEOUT")), 12000)),
      ]);
      setStatus("로그인 성공. 운영 대시보드로 이동합니다...");
      window.setTimeout(() => setLocation("/admin"), 150);
    } catch (reason) {
      console.error("[AdminLogin] Firebase sign-in failed", reason);
      if (reason instanceof Error && reason.message === "AUTH_TIMEOUT") {
        setError("Firebase 응답이 12초 안에 도착하지 않았습니다. 네트워크·도메인 설정을 확인하세요. 오류 코드: AUTH_TIMEOUT");
      } else {
        const detail = describeFirebaseAuthError(reason);
        setError(`${detail.message} 오류 코드: ${detail.code}`);
      }
      setStatus(null);
    } finally {
      setLoading(false);
      if (!error) setStatus(null);
    }
  };

  return (
    <main className="admin-auth-page">
      <section className="admin-auth-card">
        <div className="admin-auth-kicker"><ShieldCheck size={16} /> RENTAL OPERATIONS</div>
        <h1>관리자 로그인</h1>
        <p>승인된 운영자만 제품 카탈로그와 장면 구성을 관리할 수 있습니다.</p>
        <form onSubmit={submit}>
          <label>
            관리자 이메일
            <Input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </label>
          <label>
            비밀번호
            <Input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          </label>
          {status && <div className="admin-auth-status" role="status">{status}</div>}
          {error && <div className="admin-auth-error" role="alert">{error}</div>}
          <Button type="submit" disabled={loading} className="admin-auth-submit">
            <LogIn size={16} />
            {loading ? "확인 중..." : "관리자 공간으로 들어가기"}
          </Button>
        </form>
        <div className="admin-auth-security">
          <LockKeyhole size={14} />
          <span>Firebase 인증 및 최고관리자 승인 권한을 확인한 뒤에만 접근이 허용됩니다.</span>
        </div>
      </section>
    </main>
  );
}

function RoleGate({ user, children }: { user: User; children: React.ReactNode }) {
  const meQuery = trpc.admin.me.useQuery(undefined, {
    retry: 1,
    refetchOnWindowFocus: true,
  });

  if (meQuery.isLoading) {
    return <main className="admin-auth-page"><div className="admin-auth-loading">관리자 권한 확인 중...</div></main>;
  }

  if (meQuery.isError) {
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

  const role = meQuery.data?.role;

  if (role === "pending") {
    return (
      <main className="admin-auth-page">
        <section className="admin-auth-card">
          <div className="admin-auth-kicker"><ShieldCheck size={16} /> PENDING APPROVAL</div>
          <h1>승인 대기 중입니다</h1>
          <p>관리자 계정 등록이 접수되었습니다. 최고관리자의 승인 후 대시보드를 이용하실 수 있습니다.</p>
          <p style={{ fontSize: "11px", color: "#8a644c", margin: "10px 0 20px" }}>{meQuery.data?.email ?? user.email}</p>
          <Button variant="outline" onClick={() => signOut(firebaseAuth)}>다른 계정으로 로그인 / 로그아웃</Button>
        </section>
      </main>
    );
  }

  if (role === "rejected") {
    return (
      <main className="admin-auth-page">
        <section className="admin-auth-card">
          <div className="admin-auth-kicker"><LockKeyhole size={16} /> ACCESS REJECTED</div>
          <h1>관리자 접근이 거절되었습니다</h1>
          <p>관리자 승인이 거절되었거나 권한이 회수되었습니다. 최고관리자에게 문의해 주세요.</p>
          <Button variant="outline" onClick={() => signOut(firebaseAuth)}>다른 계정으로 로그인 / 로그아웃</Button>
        </section>
      </main>
    );
  }

  if (role === "agent" || role === "manager" || role === "super_admin") {
    return <>{children}</>;
  }

  return (
    <main className="admin-auth-page">
      <section className="admin-auth-card">
        <div className="admin-auth-kicker"><LockKeyhole size={16} /> ACCESS DENIED</div>
        <h1>접근 권한이 없습니다</h1>
        <p>승인된 관리자 계정으로 로그인해 주세요.</p>
        <Button onClick={() => signOut(firebaseAuth)}>다른 계정으로 로그인</Button>
      </section>
    </main>
  );
}

export function AdminProtected({ children }: { children: React.ReactNode }) {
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

  return <RoleGate user={user}>{children}</RoleGate>;
}
