import { useState } from "react";
import { signInWithCustomToken } from "firebase/auth";
import { LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { firebaseAuth } from "@/lib/firebase";
import { useLocation } from "wouter";
import { describeFirebaseAuthError } from "./adminAuthUtils";
import { ADMIN_BASE } from "@/lib/adminPath";

export function AdminLoginForm() {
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
      const loginFlow = async () => {
        const res = await fetch("/api/auth/password-login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.trim(), password }),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          const errMsg = body.message || "로그인에 실패했습니다. 잠시 후 다시 시도하세요.";
          const serverErr = new Error(errMsg);
          (serverErr as any).isServerRouteError = true;
          throw serverErr;
        }
        const { customToken } = await res.json();
        await signInWithCustomToken(firebaseAuth, customToken);
      };

      await Promise.race([
        loginFlow(),
        new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error("AUTH_TIMEOUT")), 12000)),
      ]);
      setStatus("로그인 성공. 오늘 지점 현황으로 이동합니다...");
      window.setTimeout(() => setLocation(ADMIN_BASE), 150);
    } catch (reason: any) {
      console.error("[AdminLogin] Firebase sign-in failed", reason);
      if (reason instanceof Error && reason.message === "AUTH_TIMEOUT") {
        setError("Firebase 응답이 12초 안에 도착하지 않았습니다. 네트워크·도메인 설정을 확인하세요. (AUTH_TIMEOUT)");
      } else if (reason?.isServerRouteError) {
        setError(reason.message);
      } else {
        const detail = describeFirebaseAuthError(reason);
        setError(`${detail.message} (오류 코드: ${detail.code})`);
      }
      setStatus(null);
    } finally {
      setLoading(false);
      if (!error) setStatus(null);
    }
  };

  return (
    <form onSubmit={submit}>
      <label>
        관리자 이메일
        <Input
          type="email"
          autoComplete="username"
          placeholder="admin@coway.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </label>
      <label>
        비밀번호
        <Input
          type="password"
          autoComplete="current-password"
          placeholder="비밀번호 입력"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
      </label>
      {status && <div className="admin-auth-status" role="status">{status}</div>}
      {error && <div className="admin-auth-error" role="alert">{error}</div>}
      <Button type="submit" disabled={loading} className="admin-auth-submit">
        <LogIn size={16} />
        {loading ? "확인 중..." : "관리자 공간으로 들어가기"}
      </Button>
    </form>
  );
}
