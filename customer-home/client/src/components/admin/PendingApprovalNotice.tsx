import React, { useState } from "react";
import { ShieldAlert, ShieldCheck, LockKeyhole, Send, MessageCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

export interface PendingApprovalNoticeProps {
  role: "pending" | "rejected";
  email?: string | null;
  onLogout?: () => void;
}

export function PendingApprovalNotice({ role, email, onLogout }: PendingApprovalNoticeProps) {
  const [isCooldown, setIsCooldown] = useState(false);
  const configsQuery = trpc.systemConfigs.public.useQuery(undefined, {
    retry: false,
  });

  const resendMutation = trpc.admin.resendApproval.useMutation({
    onSuccess: () => {
      toast.success("관리자에게 승인 재요청 알림을 발송했습니다.");
      setIsCooldown(true);
      setTimeout(() => setIsCooldown(false), 10 * 60 * 1000);
    },
    onError: (err) => {
      toast.error(err.message || "재승인 요청에 실패했습니다.");
    },
  });

  const contactConfig = configsQuery.data?.find((c: any) => c.key === "contact")?.valueJson;
  const contactKakao = contactConfig?.kakao || "cs376672@naver.com";

  return (
    <main className="admin-auth-page">
      <section className="admin-auth-card" style={{ maxWidth: "440px", padding: "28px 24px" }}>
        <div className="admin-auth-kicker">
          {role === "rejected" ? <LockKeyhole size={16} /> : <ShieldCheck size={16} />}
          {role === "rejected" ? "ACCESS REJECTED" : "PENDING APPROVAL"}
        </div>
        <h1 style={{ fontSize: "20px", fontWeight: 800, margin: "10px 0 6px" }}>
          {role === "rejected" ? "가입 승인이 거절되었습니다" : "가입 승인 대기 중입니다"}
        </h1>
        <p style={{ fontSize: "13px", color: "var(--admin-text-muted)", lineHeight: 1.5, margin: 0 }}>
          {role === "rejected"
            ? "지점 운영 방침 또는 정보 불일치로 승인이 거절되었습니다. 본사 또는 지점 관리자에게 문의해 주세요."
            : "새로운 운영자 계정은 지점장 또는 사장님의 승인이 필요합니다. 승인이 완료되면 모든 운영 권한이 활성화됩니다."}
        </p>

        {email && (
          <div
            style={{
              fontSize: "12px",
              color: "var(--admin-text-main)",
              background: "var(--admin-bg)",
              padding: "8px 12px",
              borderRadius: "6px",
              margin: "14px 0",
              wordBreak: "break-all",
            }}
          >
            신청 계정: <strong>{email}</strong>
          </div>
        )}

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            fontSize: "12px",
            color: "var(--admin-text-muted)",
            margin: "8px 0 16px",
          }}
        >
          <MessageCircle size={14} color="var(--admin-accent-text)" />
          <span>카카오톡 문의: <strong>{contactKakao}</strong></span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {role === "pending" && (
            <Button
              type="button"
              disabled={resendMutation.isPending || isCooldown}
              onClick={() => resendMutation.mutate()}
              style={{ background: "var(--admin-success)", color: "var(--admin-on-accent)", fontWeight: 700 }}
            >
              <Send size={14} className="mr-1" />
              {isCooldown ? "승인 요청 전송됨 (10분 쿨다운)" : resendMutation.isPending ? "전송 중..." : "승인 요청 다시 보내기"}
            </Button>
          )}

          <Button variant="outline" onClick={onLogout}>
            로그아웃 / 다른 계정으로 로그인
          </Button>
        </div>
      </section>
    </main>
  );
}
