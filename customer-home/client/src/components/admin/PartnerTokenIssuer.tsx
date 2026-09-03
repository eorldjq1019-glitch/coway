import React, { useState } from "react";
import { Copy, Check, ExternalLink, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";

export interface PartnerTokenIssuerProps {
  partnerId: string;
  branchId?: string;
  code: string;
  partnerName?: string;
}

export const PartnerTokenIssuer: React.FC<PartnerTokenIssuerProps> = ({
  partnerId,
  branchId = "main",
  code,
  partnerName = "파트너",
}) => {
  const { t } = useI18n();
  const [issuedUrl, setIssuedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const issueMutation = trpc.partnerPortal.issueToken.useMutation({
    onSuccess: (data) => {
      // In local/production, link points to partners-recruiting app portal: /partner/p/:token
      const portalUrl = `${window.location.origin.replace("5173", "3000")}/partner/p/${data.token}`;
      setIssuedUrl(portalUrl);
      navigator.clipboard.writeText(portalUrl);
      setCopied(true);
      toast.success(t("partnerPortal.linkCopied"));
      setTimeout(() => setCopied(false), 2500);
    },
    onError: (err) => {
      toast.error(err.message || t("partnerPortal.issueError"));
    },
  });

  const handleIssue = () => {
    issueMutation.mutate({ partnerId, branchId, code });
  };

  return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-medium text-slate-300">
          <ShieldCheck className="h-4 w-4 text-cyan-400" />
          <span>{partnerName} {t("partnerPortal.sessionTitle")}</span>
        </div>
        <button
          type="button"
          onClick={handleIssue}
          disabled={issueMutation.isPending}
          className="flex items-center gap-1 rounded-lg bg-cyan-600/90 px-2.5 py-1 font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
          <span>{copied ? t("partnerPortal.copied") : t("partnerPortal.copyLink")}</span>
        </button>
      </div>

      {issuedUrl && (
        <div className="flex items-center justify-between rounded-lg bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] text-slate-400">
          <span className="truncate max-w-[240px]">{issuedUrl}</span>
          <a
            href={issuedUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-0.5 text-cyan-400 hover:text-cyan-300 ml-2"
          >
            <span>{t("partnerPortal.open")}</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}
    </div>
  );
};
export default PartnerTokenIssuer;
