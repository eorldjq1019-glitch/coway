import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { fmtKst } from "@/lib/adminDate";
import { Lock, RefreshCw } from "lucide-react";

const STAGE_LABELS: Record<number, string> = {
  1: "1단계(5분)",
  2: "2단계(10분)",
  3: "3단계(30분)",
  4: "4단계(관리자 해제)",
};

const KIND_LABELS: Record<string, string> = {
  otp: "OTP",
  pw: "비밀번호",
};

export function AuthLocksPanel() {
  const utils = trpc.useUtils();
  const locksQuery = trpc.authLocks.list.useQuery();
  const unlockMutation = trpc.authLocks.unlock.useMutation({
    onSuccess: () => {
      toast.success("잠금을 해제했습니다.");
      utils.authLocks.list.invalidate();
    },
    onError: (err) => toast.error(err.message || "해제 실패"),
  });

  const locks = locksQuery.data ?? [];

  return (
    <div style={{ backgroundColor: "var(--admin-card)", border: "1px solid var(--admin-card-border)", borderRadius: "12px", padding: "16px 20px", margin: "14px 0" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "10px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Lock size={16} style={{ color: "var(--admin-accent-text)" }} />
          <h2 style={{ fontSize: "15px", fontWeight: 700, margin: 0, color: "var(--admin-text-main)" }}>로그인 잠금</h2>
        </div>
        <Button variant="ghost" size="sm" onClick={() => locksQuery.refetch()} disabled={locksQuery.isFetching}>
          <RefreshCw size={13} className={locksQuery.isFetching ? "animate-spin" : ""} />
        </Button>
      </div>

      <p style={{ fontSize: "12px", color: "var(--admin-text-muted)", margin: "0 0 14px 0" }}>
        인증을 여러 번 틀려 잠긴 계정입니다. 확인 후 잠금을 풀어 주세요.
      </p>

      {locksQuery.isLoading ? (
        <div style={{ textAlign: "center", padding: "20px 0", color: "var(--admin-text-muted)", fontSize: "13px" }}>잠금 목록 조회 중...</div>
      ) : locks.length === 0 ? (
        <div style={{ textAlign: "center", padding: "20px 0", color: "var(--admin-text-muted)", fontSize: "13px" }}>잠긴 계정이 없습니다.</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {locks.map((item) => {
            const kindText = KIND_LABELS[item.kind] || item.kind;
            const targetText = item.name || item.email || item.emailMasked || "-";
            const stageText = STAGE_LABELS[item.stage] || `${item.stage}단계`;
            const statusText = item.stage >= 4
              ? "풀리는 시각: 관리자 해제 필요"
              : item.active && item.lockedUntil
                ? `풀리는 시각: ${fmtKst(item.lockedUntil)}`
                : "이미 풀림 · 24시간 안에 다시 5번 틀리면 다음 단계로 잠김";

            return (
              <div key={item.id} style={{ border: "1px solid var(--admin-card-border)", borderRadius: "8px", padding: "10px 14px", display: "flex", alignItems: "center", justifyContent: "space-between", backgroundColor: "var(--admin-bg)" }}>
                <div>
                  <div style={{ fontSize: "13px", fontWeight: 600, color: "var(--admin-text-main)", display: "flex", alignItems: "center", gap: "8px" }}>
                    <span>[{kindText}]</span>
                    <span>{targetText}</span>
                    <span style={{ fontSize: "11px", fontWeight: 500, color: "var(--admin-accent-text)", padding: "2px 6px", backgroundColor: "var(--admin-card)", borderRadius: "4px" }}>{stageText}</span>
                  </div>
                  <div style={{ fontSize: "11px", color: "var(--admin-text-muted)", marginTop: "4px" }}>
                    {statusText}
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  style={{ color: "var(--admin-danger-text)", borderColor: "var(--admin-danger-border)", height: "28px", fontSize: "12px" }}
                  disabled={unlockMutation.isPending}
                  onClick={() => unlockMutation.mutate({ id: item.id })}
                >
                  잠금 해제
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
