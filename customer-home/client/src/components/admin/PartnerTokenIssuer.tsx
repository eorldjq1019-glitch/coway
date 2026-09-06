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
  initialPortalLinkSentAt?: string | null;
  onSentChanged?: () => void;
}

export const PartnerTokenIssuer: React.FC<PartnerTokenIssuerProps> = ({
  partnerId,
  branchId = "main",
  code,
  partnerName = "파트너",
  consultationId,
  initialPortalLinkSentAt = null,
  onSentChanged,
}) => {
  const { t } = useI18n();
  const [issuedUrl, setIssuedUrl] = useState<string | null>(null);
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
      setTimeout(() => setCopied(false), 2500);
    },
    onError: (err) => {
      toast.error(err.message || t("partnerPortal.issueError", { defaultValue: "토큰 발급 실패" }));
    },
  });

  const markSentMutation = trpc.partnerAdmin.markPortalLinkSent.useMutation({
    onSuccess: (data) => {
      setPortalLinkSentAt(data.portalLinkSentAt ? String(data.portalLinkSentAt) : null);
      toast.success(data.portalLinkSentAt ? t("inbox.linkSentMarked") : t("inbox.linkSentCancelled"));
      onSentChanged?.();
    },
    onError: (err) => toast.error(err.message || t("inbox.statusChangeFail")),
  });

  const handleIssue = () => {
    issueMutation.mutate({ partnerId, branchId, code });
  };

  const handleCopySms = () => {
    if (!issuedUrl) return;
    const text = prepareSmsTemplate({ partnerName, portalUrl: issuedUrl });
    navigator.clipboard.writeText(text);
    setSmsCopied(true);
    toast.success(t("inbox.smsCopied"));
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
          <span>{partnerName} {t("partnerPortal.sessionTitle", { defaultValue: "포털 세션 링크" })}</span>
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

      {/* 승인 통지 체크리스트 */}
      <div className="flex items-center justify-between border-t border-slate-800/80 pt-2 text-[11px]">
        <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-300">
          <input
            type="checkbox"
            checked={Boolean(portalLinkSentAt)}
            onChange={handleToggleSent}
            disabled={markSentMutation.isPending}
            className="h-3.5 w-3.5 rounded border-slate-700 bg-slate-900 text-cyan-500"
          />
          <span>{t("inbox.sentCheckbox")}</span>
        </label>
        {portalLinkSentAt ? (
          <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 font-medium text-emerald-400 border border-emerald-500/20">
            {t("inbox.sentBadge")}
          </span>
        ) : (
          <span className="flex items-center gap-1 rounded bg-amber-500/10 px-1.5 py-0.5 font-medium text-amber-300 border border-amber-500/20">
            <AlertCircle className="h-3 w-3 text-amber-400" />
            <span>{t("inbox.unsentBadge")}</span>
          </span>
        )}
      </div>
    </div>
  );
};
export default PartnerTokenIssuer;
