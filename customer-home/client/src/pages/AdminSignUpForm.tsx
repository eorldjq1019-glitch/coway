import { useState } from "react";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { UserPlus, Shield, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { firebaseAuth } from "@/lib/firebase";
import { trpc } from "@/lib/trpc";
import { describeFirebaseAuthError } from "./adminAuthUtils";

export function AdminSignUpForm() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [requestedRole, setRequestedRole] = useState<"agent" | "manager">("agent");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [profileError, setProfileError] = useState(false);

  const registerProfile = trpc.admin.registerProfile.useMutation();

  const handleRegisterProfile = async (n: string, p: string, r: "agent" | "manager") => {
    setLoading(true);
    try {
      await registerProfile.mutateAsync({ name: n, phone: p, requestedRole: r });
      setProfileError(false);
      setError(null);
      setStatus("계정 신청이 완료되었습니다. 승인 대기 화면으로 전환합니다...");
      return true;
    } catch {
      setProfileError(true);
      setError("프로필 저장에 실패했습니다. 잠시 후 다시 시도해 주세요.");
      setStatus(null);
      return false;
    } finally {
      setLoading(false);
    }
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/[^0-9]/g, "");
    if (raw.length <= 11) {
      if (raw.length <= 3) {
        setPhone(raw);
      } else if (raw.length <= 7) {
        setPhone(`${raw.slice(0, 3)}-${raw.slice(3)}`);
      } else {
        setPhone(`${raw.slice(0, 3)}-${raw.slice(3, 7)}-${raw.slice(7)}`);
      }
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const cleanPhone = phone.trim();

    if (trimmedName.length < 2) {
      setError("상담원 성함을 2자 이상 입력해 주세요.");
      return;
    }
    if (cleanPhone.replace(/[^0-9]/g, "").length < 10) {
      setError("연락처를 올바른 전화번호 형식(10~11자리)으로 입력해 주세요.");
      return;
    }
    if (password.length < 6) {
      setError("비밀번호는 최소 6자 이상이어야 합니다.");
      return;
    }
    if (password !== passwordConfirm) {
      setError("비밀번호와 비밀번호 확인이 일치하지 않습니다.");
      return;
    }

    setStatus("관리자 계정 등록 요청을 처리 중입니다...");
    setLoading(true);

    try {
      const userCredential = await createUserWithEmailAndPassword(firebaseAuth, trimmedEmail, password);
      if (userCredential.user) {
        await updateProfile(userCredential.user, { displayName: trimmedName });
        await userCredential.user.getIdToken(true);
        const ok = await handleRegisterProfile(trimmedName, cleanPhone, requestedRole);
        if (!ok) return;
      }
      setStatus("계정 신청이 완료되었습니다. 승인 대기 화면으로 전환합니다...");
    } catch (reason) {
      console.error("[AdminSignUp] Firebase sign-up failed", reason);
      const detail = describeFirebaseAuthError(reason);
      setError(`${detail.message} (오류 코드: ${detail.code})`);
      setStatus(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <label>
        상담원 이름
        <Input
          type="text"
          placeholder="홍길동"
          autoComplete="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
        />
      </label>
      <label>
        연락처 (전화번호)
        <Input
          type="tel"
          placeholder="010-1234-5678"
          autoComplete="tel"
          value={phone}
          onChange={handlePhoneChange}
          required
        />
      </label>
      <label>
        신청 직책 (희망 권한)
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginTop: "4px" }}>
          <button
            type="button"
            className={`admin-auth-tab ${requestedRole === "agent" ? "active" : ""}`}
            style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "6px", border: "1px solid #d5c7b8" }}
            onClick={() => setRequestedRole("agent")}
          >
            <UserCheck size={14} /> 상담원
          </button>
          <button
            type="button"
            className={`admin-auth-tab ${requestedRole === "manager" ? "active" : ""}`}
            style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "6px", border: "1px solid #d5c7b8" }}
            onClick={() => setRequestedRole("manager")}
          >
            <Shield size={14} /> 관리자팀장
          </button>
        </div>
      </label>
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
        비밀번호 (6자 이상)
        <Input
          type="password"
          autoComplete="new-password"
          placeholder="비밀번호 6자 이상"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
      </label>
      <label>
        비밀번호 확인
        <Input
          type="password"
          autoComplete="new-password"
          placeholder="비밀번호 다시 입력"
          value={passwordConfirm}
          onChange={(event) => setPasswordConfirm(event.target.value)}
          required
        />
      </label>
      {status && <div className="admin-auth-status" role="status">{status}</div>}
      {error && <div className="admin-auth-error" role="alert">{error}</div>}
      {profileError && (
        <Button type="button" variant="outline" disabled={loading} className="admin-auth-submit" style={{ marginTop: "4px" }} onClick={() => handleRegisterProfile(name.trim(), phone.trim(), requestedRole)}>
          프로필 저장 재시도
        </Button>
      )}
      <Button type="submit" disabled={loading} className="admin-auth-submit">
        <UserPlus size={16} />
        {loading ? "신청 처리 중..." : "관리자 계정 신청하기"}
      </Button>
    </form>
  );
}
