import React, { useState } from "react";
import { ShieldAlert, RotateCcw, AlertTriangle, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { canResetMfa, type UserRole } from "@/../../server/_core/roles";

export interface MfaRecoveryPanelProps {
  variant?: "banner" | "row";
  currentUserRole?: string;
  currentUserId?: string;
  targetUser?: {
    openId: string;
    email?: string | null;
    name?: string | null;
    role?: string;
  };
  users?: Array<{
    openId?: string;
    role?: string;
  }>;
  onResetSuccess?: () => void;
}

export function MfaRecoveryPanel({
  variant,
  currentUserRole,
  currentUserId,
  targetUser,
  users,
  onResetSuccess,
}: MfaRecoveryPanelProps) {
  const { t } = useI18n();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [reason, setReason] = useState("");

  const disableMutation = trpc.securityMfa.disable.useMutation({
    onSuccess: () => {
      toast.success(t("mfa.recoveryResetSuccess") || "OTP가 성공적으로 초기화되었습니다.");
      setDialogOpen(false);
      setReason("");
      onResetSuccess?.();
    },
    onError: (err) => {
      toast.error(err.message || "OTP 초기화 실패");
    },
  });

  const isBanner = variant === "banner" || (!variant && !targetUser);

  if (isBanner) {
    const recoveryAdminCount = (users || []).filter(
      (u) => u.role === "super_admin" || u.role === "president"
    ).length;
    if (users === undefined || recoveryAdminCount >= 2) return null;
    return (
      <div
        className="rounded-xl border border-[var(--admin-warning-border)] bg-[var(--admin-warning-soft)] p-3 text-[var(--admin-warning-text)] flex items-center gap-2 mb-4 text-xs font-semibold"
        role="alert"
      >
        <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--admin-warning-text)]" />
        <span>{t("mfa.recoverySingleAdminWarning") || "복구 가능한 관리자가 1명입니다. 분실 시 복구할 수 없으니 1명 더 지정하세요."}</span>
      </div>
    );
  }

  if (!targetUser || !currentUserRole) {
    return null;
  }

  const canSee = canResetMfa(currentUserRole as UserRole, (targetUser.role || "agent") as UserRole);
  if (!canSee) {
    return null;
  }

  const isSelf = Boolean(currentUserId && currentUserId === targetUser.openId);
  const canAct = canResetMfa(
    { openId: currentUserId, role: currentUserRole as UserRole },
    { openId: targetUser.openId, role: (targetUser.role || "agent") as UserRole }
  );

  const handleReset = (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 5) {
      toast.error("사유는 5자 이상 입력해주세요.");
      return;
    }
    disableMutation.mutate({ targetOpenId: targetUser.openId, reason: reason.trim() });
  };

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={!canAct}
        title={!canAct ? (t("mfa.recoverySelfResetForbidden") || "본인 계정의 OTP는 직접 초기화할 수 없습니다.") : undefined}
        onClick={() => setDialogOpen(true)}
        className="text-xs border-[var(--admin-warning-border)] text-[var(--admin-warning-text)] hover:bg-[var(--admin-warning-soft)]"
      >
        <RotateCcw className="h-3 w-3 mr-1" />
        {t("mfa.recoveryResetBtn") || "OTP 초기화"}
      </Button>

      {dialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-5 shadow-2xl space-y-4 text-[var(--admin-text-main)] text-xs">
            <div className="flex items-center justify-between border-b border-[var(--admin-card-border)] pb-2">
              <div className="flex items-center gap-2 text-[var(--admin-warning-text)] font-bold text-sm">
                <ShieldAlert className="h-4 w-4" />
                <span>{t("mfa.recoveryResetDialogTitle") || "관리자 OTP 초기화"}</span>
              </div>
              <button type="button" onClick={() => setDialogOpen(false)} className="text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]">
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-[var(--admin-text-muted)]">
              대상: <strong className="text-[var(--admin-text-main)]">{targetUser.name || targetUser.email || targetUser.openId}</strong>
            </p>

            <form onSubmit={handleReset} className="space-y-3">
              <div>
                <label className="block text-[11px] text-[var(--admin-text-muted)] mb-1">
                  {t("mfa.recoveryResetReasonLabel") || "초기화 사유 (최소 5자)"}
                </label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={t("mfa.recoveryResetReasonPlaceholder") || "단말기 분실 등 상세 사유"}
                  className="w-full rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-bg)] px-3 py-2 text-[var(--admin-text-main)] placeholder:text-[var(--admin-text-muted)] focus:border-[var(--admin-warning)] focus:outline-none"
                  autoFocus
                />
              </div>

              <div className="flex gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setDialogOpen(false)}
                  className="flex-1 rounded-xl"
                >
                  {t("mfa.recoveryResetCancelBtn") || "취소"}
                </Button>
                <Button
                  type="submit"
                  disabled={reason.trim().length < 5 || disableMutation.isPending}
                  className="flex-1 rounded-xl bg-[var(--admin-warning)] hover:opacity-90 text-[var(--admin-on-accent)] font-bold disabled:opacity-50"
                >
                  {disableMutation.isPending ? "처리 중..." : (t("mfa.recoveryResetConfirmBtn") || "초기화 실행")}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
export default MfaRecoveryPanel;
