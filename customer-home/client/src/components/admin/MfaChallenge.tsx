import React, { useState } from "react";
import { useI18n } from "@/lib/i18n/useI18n";
import { ShieldAlert, KeyRound, ArrowRight, AlertTriangle, Check, Copy, Download } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export interface MfaChallengeProps {
  onSuccess?: () => void;
  onLogout?: () => void;
}

export function MfaChallenge({ onSuccess, onLogout }: MfaChallengeProps) {
  const { t } = useI18n();
  const [code, setCode] = useState("");
  const [isBackupMode, setIsBackupMode] = useState(false);
  const [lowBackupCount, setLowBackupCount] = useState<number | null>(null);
  const [regenTotp, setRegenTotp] = useState("");
  const [newBackupCodes, setNewBackupCodes] = useState<string[] | null>(null);
  const [copiedNewCodes, setCopiedNewCodes] = useState(false);

  const utils = trpc.useUtils();
  const verifyMutation = trpc.securityMfa.challenge.verify.useMutation({
    onSuccess: async (data: any) => {
      toast.success(t("mfa.verified"));
      await utils.auth.me.invalidate();
      const remaining = typeof data?.backupCodesRemaining === "number"
        ? data.backupCodesRemaining
        : typeof data?.remainingBackupCodes === "number"
          ? data.remainingBackupCodes
          : null;
      if (typeof remaining === "number" && remaining <= 2) {
        setLowBackupCount(remaining);
      } else {
        onSuccess?.();
      }
    },
    onError: (err) => toast.error(err.message || t("mfa.invalidLength")),
  });

  const regenMutation = trpc.securityMfa.regenerateBackupCodes.useMutation({
    onSuccess: (data) => {
      toast.success(t("mfa.recoveryRegenSuccess") || "백업코드가 새로 발급되었습니다.");
      setNewBackupCodes(data.backupCodes);
    },
    onError: (err) => toast.error(err.message || "백업코드 재발급 실패"),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    verifyMutation.mutate({ token: code.trim() });
  };

  const handleRegenSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (regenTotp.length !== 6) { toast.error(t("mfa.invalidLength")); return; }
    regenMutation.mutate({ token: regenTotp.trim() });
  };

  const copyNewCodes = () => {
    if (!newBackupCodes) return;
    navigator.clipboard.writeText(newBackupCodes.join("\n"));
    setCopiedNewCodes(true);
    setTimeout(() => setCopiedNewCodes(false), 2000);
  };

  const downloadNewCodes = () => {
    if (!newBackupCodes) return;
    const url = URL.createObjectURL(new Blob([newBackupCodes.join("\r\n")], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = "coway-mfa-backup-codes.txt"; a.click();
    URL.revokeObjectURL(url);
  };

  if (lowBackupCount !== null) {
    return (
      <div className="rounded-2xl border border-[var(--admin-warning-border)] bg-[var(--admin-card)] p-6 text-xs text-[var(--admin-text-main)] shadow-2xl backdrop-blur-md space-y-4 max-w-sm mx-auto">
        <div className="flex items-center gap-2 border-b border-[var(--admin-card-border)] pb-3 text-[var(--admin-warning-text)]">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <h4 className="text-sm font-bold">
            {t("mfa.recoveryLowWarning", { count: lowBackupCount }) || `백업코드가 ${lowBackupCount}개 남았습니다. 재발급하세요.`}
          </h4>
        </div>

        {!newBackupCodes ? (
          <form onSubmit={handleRegenSubmit} className="space-y-3">
            <p className="text-[var(--admin-text-muted)]">
              인증 앱에서 현재 6자리 번호를 입력하여 백업코드 8개를 즉시 재발급받을 수 있습니다.
            </p>
            <input
              type="text"
              maxLength={6}
              value={regenTotp}
              onChange={(e) => setRegenTotp(e.target.value.replace(/\D/g, ""))}
              placeholder="000000"
              className="w-full rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-3 py-2 text-center font-mono text-lg font-bold tracking-widest text-[var(--admin-accent-text)] focus:border-[var(--admin-accent)] focus:outline-none"
              autoFocus
            />
            <div className="flex gap-2 pt-1">
              <Button type="button" variant="ghost" onClick={() => onSuccess?.()} className="flex-1 rounded-xl text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]">
                나중에 하기
              </Button>
              <Button type="submit" disabled={regenTotp.length !== 6 || regenMutation.isPending} className="flex-1 rounded-xl bg-[var(--admin-warning)] font-bold text-white hover:opacity-90 disabled:opacity-50">
                {regenMutation.isPending ? "재발급 중..." : (t("mfa.recoveryRegenBtn") || "재발급")}
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-2.5 font-mono text-[11px] text-[var(--admin-warning-text)]">
              {newBackupCodes.map((c) => <div key={c} className="rounded bg-[var(--admin-card)] px-2 py-1 text-center select-all border border-[var(--admin-card-border)]">{c}</div>)}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={copyNewCodes} className="flex-1 flex items-center justify-center gap-1 rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] py-1.5 font-bold text-[var(--admin-text-main)] hover:bg-[var(--admin-accent-glow)]">
                {copiedNewCodes ? <Check className="h-3 w-3 text-[var(--admin-success-text)]" /> : <Copy className="h-3 w-3" />}
                <span>{copiedNewCodes ? t("mfa.copied") : t("mfa.copyCodes")}</span>
              </button>
              <button type="button" onClick={downloadNewCodes} className="flex-1 flex items-center justify-center gap-1 rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] py-1.5 font-bold text-[var(--admin-text-main)] hover:bg-[var(--admin-accent-glow)]">
                <Download className="h-3 w-3" />
                <span>{t("mfa.recoveryDownloadTxt") || "다운로드"}</span>
              </button>
            </div>
            <Button type="button" onClick={() => onSuccess?.()} className="w-full rounded-xl bg-[var(--admin-success)] font-bold text-white hover:opacity-90">
              {t("mfa.completeBtn") || "완료하고 로그인"}
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-6 text-xs text-[var(--admin-text-main)] shadow-2xl backdrop-blur-md space-y-4 max-w-sm mx-auto">
      <div className="flex items-center gap-2.5 border-b border-[var(--admin-card-border)] pb-3">
        <ShieldAlert className="h-5 w-5 text-[var(--admin-warning-text)]" />
        <div>
          <h4 className="text-sm font-bold text-[var(--admin-text-main)]">{t("mfa.title")}</h4>
          <p className="text-[11px] text-[var(--admin-text-muted)]">{t("mfa.subtitle")}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <p className="text-[var(--admin-text-muted)] leading-relaxed">
          {isBackupMode ? t("mfa.backupDesc") : t("mfa.setupInstructions")}
        </p>
        <div>
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder={isBackupMode ? "4B2A-91C0" : "000000"}
            maxLength={isBackupMode ? 11 : 6}
            className="w-full rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-3 py-2.5 text-center font-mono text-lg font-bold tracking-widest text-[var(--admin-accent-text)] focus:border-[var(--admin-accent)] focus:outline-none"
            autoFocus
          />
        </div>
        <Button type="submit" disabled={verifyMutation.isPending || code.length < 6} className="w-full rounded-xl bg-[var(--admin-accent)] py-2.5 font-bold text-[var(--admin-on-accent)] hover:opacity-90 disabled:opacity-50">
          {verifyMutation.isPending ? t("mfa.verifying") : t("mfa.verifyBtn")}
          <ArrowRight className="ml-1.5 h-4 w-4" />
        </Button>
      </form>

      <div className="flex items-center justify-between pt-2 border-t border-[var(--admin-card-border)] text-[11px]">
        <button
          type="button"
          onClick={() => { setIsBackupMode(!isBackupMode); setCode(""); }}
          className="text-[var(--admin-accent-text)] hover:underline flex items-center gap-1 text-left"
        >
          <KeyRound className="h-3 w-3 shrink-0" />
          <span>{isBackupMode ? (t("mfa.recoveryTotpLink") || "인증 앱 번호로 로그인") : (t("mfa.recoveryLoginLink") || "인증 앱을 쓸 수 없나요? 백업코드로 로그인")}</span>
        </button>

        {onLogout && (
          <button type="button" onClick={onLogout} className="text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)] shrink-0 ml-2">
            {t("mfa.logout")}
          </button>
        )}
      </div>
    </div>
  );
}
export default MfaChallenge;
