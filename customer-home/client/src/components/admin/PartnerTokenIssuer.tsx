import React, { useState } from "react";
import { Copy, Check, ExternalLink, ShieldCheck, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { prepareSmsTemplate } from "@/lib/smsTemplates";

export interface PartnerTokenIssuerProps {
  partnerId: string;
  branchId?: string;
  code: string;
  partnerName?: string;
  consultationId?: string;
  initialPortalToken?: string | null;
  initialPortalUrl?: string | null;
  initialPortalLinkSentAt?: string | null;
  onSentChanged?: () => void;
}

export const PartnerTokenIssuer: React.FC<PartnerTokenIssuerProps> = ({
  partnerId,
  branchId = "main",
  code,
  partnerName,
  consultationId,
  initialPortalToken = null,
  initialPortalUrl = null,
  initialPortalLinkSentAt = null,
  onSentChanged,
}) => {
  const { t } = useI18n();
  const effectivePartnerName = partnerName || t("partnerPortal.defaultPartnerName", { defaultValue: "파트너" });
  const [issuedUrl, setIssuedUrl] = useState<string | null>(initialPortalUrl || (initialPortalToken ? `/partner/p/${initialPortalToken}` : null));
  const [copied, setCopied] = useState(false);
  const [smsCopied, setSmsCopied] = useState(false);
  const [portalLinkSentAt, setPortalLinkSentAt] = useState<string | null>(initialPortalLinkSentAt);

  const issueMutation = trpc.partnerPortal.issueToken.useMutation({
    onSuccess: (data) => {
      const portalUrl = `${window.location.origin}/partner/p/${data.token}`;
      setIssuedUrl(portalUrl);
      navigator.clipboard.writeText(portalUrl);
      setCopied(true);
      toast.success(t("partnerPortal.linkCopied", { defaultValue: "포털 접속 링크가 복사되었습니다." }));
      tokensQuery?.refetch?.();
      setTimeout(() => setCopied(false), 2500);
    },
    onError: (err) => {
      toast.error(err.message || t("partnerPortal.issueError", { defaultValue: "토큰 발급 실패" }));
    },
  });

  const tokensQuery = (trpc.partnerAdmin as any)?.activePortalTokens?.useQuery?.(
    { partnerId: consultationId || partnerId },
    { enabled: Boolean(consultationId || partnerId) }
  );

  const revokeMutation = (trpc.partnerAdmin as any)?.revokePortalToken?.useMutation?.({
    onSuccess: () => {
      toast.success(t("partnerPortal.tokenRevoked", { defaultValue: "포털 토큰이 폐기되었습니다." }));
      tokensQuery?.refetch?.();
    },
    onError: (err: any) => {
      toast.error(err?.message || t("partnerPortal.revokeFailed", { defaultValue: "토큰 폐기 실패" }));
    },
  });

  const handleRevoke = (jti: string) => {
    const ok = window.confirm(t("partnerPortal.revokeConfirm", { defaultValue: "이 포털 토큰을 폐기하시겠습니까? 해당 링크는 즉시 무효화됩니다." }));
    if (!ok) return;
    revokeMutation?.mutate?.({ jti, reason: "admin_manual_revoke" });
  };

  const markSentMutation = trpc.partnerAdmin.markPortalLinkSent.useMutation({
    onSuccess: (data) => {
      setPortalLinkSentAt(data.portalLinkSentAt ? String(data.portalLinkSentAt) : null);
      toast.success(data.portalLinkSentAt ? t("inbox.linkSentMarked", { defaultValue: "포털 링크 발송 완료 처리되었습니다." }) : t("inbox.linkSentCancelled", { defaultValue: "포털 링크 발송 상태가 취소되었습니다." }));
      onSentChanged?.();
    },
    onError: (err) => toast.error(err.message || t("inbox.statusChangeFail", { defaultValue: "발송 상태 변경 실패" })),
  });

  const handleIssue = () => {
    issueMutation.mutate({ partnerId, branchId, code });
  };

  const handleCopySms = () => {
    if (!issuedUrl) return;
    const text = prepareSmsTemplate({ partnerName: effectivePartnerName, portalUrl: issuedUrl });
    navigator.clipboard.writeText(text);
    setSmsCopied(true);
    toast.success(t("inbox.smsCopied", { defaultValue: "문자 안내 문구가 복사되었습니다." }));
    setTimeout(() => setSmsCopied(false), 2500);
  };

  const handleToggleSent = (e: React.ChangeEvent<HTMLInputElement>) => {
    const targetId = consultationId || partnerId;
    markSentMutation.mutate({ consultationId: targetId, sent: e.target.checked });
  };

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-medium text-slate-300">
          <ShieldCheck className="h-4 w-4 text-cyan-400" />
          <span>{effectivePartnerName} {t("partnerPortal.sessionTitle", { defaultValue: "포털 세션 링크" })}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopySms}
            disabled={!issuedUrl}
            className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-slate-300 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {smsCopied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            <span>{smsCopied ? t("inbox.smsCopiedBtn", { defaultValue: "복사됨" }) : t("inbox.smsTextBtn", { defaultValue: "문자 문구" })}</span>
          </button>
          <button
            type="button"
            onClick={handleIssue}
            disabled={issueMutation.isPending}
            className="flex items-center gap-1 rounded-lg bg-cyan-600/90 px-2.5 py-1 font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
            <span>{copied ? t("partnerPortal.copied", { defaultValue: "복사됨" }) : t("partnerPortal.copyLink", { defaultValue: "링크 복사" })}</span>
          </button>
        </div>
      </div>

      {issuedUrl && (
        <div className="flex items-center justify-between rounded-lg bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] text-slate-400">
          <span className="truncate max-w-[240px]">{issuedUrl}</span>
          <a href={issuedUrl} target="_blank" rel="noreferrer" className="flex items-center gap-0.5 text-cyan-400 hover:text-cyan-300 ml-2">
            <span>{t("partnerPortal.open", { defaultValue: "열기" })}</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}

      {/* Approval notice checklist */}
      <div className="flex items-center justify-between border-t border-slate-800/80 pt-2 text-[11px]">
        <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-300">
          <input
            type="checkbox"
            checked={Boolean(portalLinkSentAt)}
            onChange={handleToggleSent}
            disabled={markSentMutation.isPending}
            className="h-3.5 w-3.5 rounded border-slate-700 bg-slate-900 text-cyan-500"
          />
          <span>{t("inbox.sentCheckbox", { defaultValue: "포털 링크 발송 완료" })}</span>
        </label>
        {portalLinkSentAt ? (
          <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 font-medium text-emerald-400 border border-emerald-500/20">
            {t("inbox.sentBadge", { defaultValue: "발송 완료" })}
          </span>
        ) : (
          <span className="flex items-center gap-1 rounded bg-amber-500/10 px-1.5 py-0.5 font-medium text-amber-300 border border-amber-500/20">
            <AlertCircle className="h-3 w-3 text-amber-400" />
            <span>{t("inbox.unsentBadge", { defaultValue: "미발송" })}</span>
          </span>
        )}
      </div>

      {tokensQuery?.data && tokensQuery.data.length > 0 && (
        <div className="flex flex-col gap-1.5 border-t border-slate-800/80 pt-2 text-[11px]">
          <div className="flex items-center justify-between text-slate-400">
            <span className="font-medium text-slate-300">{t("partnerPortal.activeTokens", { defaultValue: "활성 포털 토큰" })}</span>
            <span>{tokensQuery.data.length}</span>
          </div>
          <div className="flex flex-col gap-1">
            {tokensQuery.data.map((tok: any) => (
              <div key={tok.jti} className="flex items-center justify-between rounded bg-slate-900 px-2 py-1">
                <div className="flex items-center gap-1.5 font-mono text-[11px]">
                  <span className="text-cyan-400">{tok.jti.slice(0, 8)}...</span>
                  <span className="text-slate-500">
                    {tok.exp ? new Date(tok.exp * 1000).toLocaleDateString() : ""}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleRevoke(tok.jti)}
                  disabled={Boolean(revokeMutation?.isPending)}
                  className="rounded border border-rose-800/50 bg-rose-950/40 px-1.5 py-0.5 text-[11px] font-medium text-rose-400 hover:bg-rose-900/60 disabled:opacity-50"
                >
                  {t("partnerPortal.revokeBtn", { defaultValue: "폐기" })}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
export default PartnerTokenIssuer;
