import React, { useState } from "react";
import { useI18n } from "@/lib/i18n/useI18n";
import { Bot, Copy, Check, MessageSquare, ExternalLink, XCircle, Trash2, Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

export interface LeadInboxPanelProps {
  lead: {
    id: string; name: string; phone: string;
    source?: string | { channel?: string; landing?: string; landingSlug?: string; utm_source?: string; utm_campaign?: string } | null | undefined;
    status?: string; leadStage?: string;
    confirmationToken?: string; agent?: { name: string; version?: string; contact?: string } | null;
    createdAt?: any; cancelReason?: string | null; cancelReasonDetail?: string | null;
    deletionRequestedAt?: any; deletionDueAt?: any;
  };
  onClose?: () => void;
  onRefresh?: () => void;
}

export const LeadInboxPanel: React.FC<LeadInboxPanelProps> = ({ lead, onRefresh }) => {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const utils = trpc.useUtils();

  const cancelMut = trpc.leadInbox.processCancel.useMutation({
    onSuccess: () => {
      toast.success(t("inbox.cancelSuccess"));
      utils.leadInbox.list.invalidate();
      onRefresh?.();
    },
    onError: (err) => toast.error(err.message || t("inbox.cancelFail")),
  });

  const deletionMut = trpc.leadInbox.processDeletion.useMutation({
    onSuccess: (res: any) => {
      if (res?.preserved) toast.info(res.reason || t("inbox.deletionPreserved"));
      else toast.success(t("inbox.deletionSuccess"));
      utils.leadInbox.list.invalidate();
      onRefresh?.();
    },
    onError: (err) => toast.error(err.message || t("inbox.deletionFail")),
  });

  const isAgent = lead.source === "agent";
  const landing = typeof lead.source === "object" && lead.source?.channel === "promo" ? lead.source : null;
  const isPending = lead.status === "agent_pending_confirmation";
  const isConfirmed = lead.status === "confirmed", isExpired = lead.status === "expired";
  const isCancelRequested = lead.status === "cancel_requested";
  const isDeletionRequested = Boolean(lead.deletionRequestedAt);

  if (!isAgent && !isCancelRequested && !isDeletionRequested && !landing) return null;

  const confirmUrl = lead.confirmationToken ? `${typeof window !== "undefined" ? window.location.origin : ""}/confirm/${encodeURIComponent(lead.confirmationToken)}` : "";
  const smsText = t("agent.confirmSmsTemplate", { name: lead.name, url: confirmUrl });

  const handleCopy = () => {
    if (!confirmUrl) return;
    navigator.clipboard.writeText(smsText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-xs">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 flex-wrap">
          {isAgent && (
            <span className="inline-flex items-center gap-1 rounded-md bg-purple-500/10 border border-purple-500/30 px-2 py-0.5 text-[11px] font-semibold text-purple-300">
              <Bot className="w-3 h-3" />
              <span>{t("agent.badge")}</span>
            </span>
          )}
          {landing && (
            <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/10 border border-sky-500/30 px-2 py-0.5 text-[11px] font-semibold text-sky-300">
              <Megaphone className="w-3 h-3" />
              <span>{t("inbox.landingBadge")} · {landing.landing ?? "/promo"}{landing.utm_source ? ` · ${landing.utm_source}` : ""}</span>
            </span>
          )}
          {isPending && <span className="rounded-md bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 text-[11px] font-medium text-amber-300">{t("agent.pendingConfirmation")}</span>}
          {isConfirmed && <span className="rounded-md bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-medium text-emerald-300">{t("agent.confirmed")}</span>}
          {isExpired && <span className="rounded-md bg-rose-500/10 border border-rose-500/30 px-2 py-0.5 text-[11px] font-medium text-rose-300">{t("agent.expired")}</span>}
          {isCancelRequested && <span className="rounded-md bg-rose-500/10 border border-rose-500/30 px-2 py-0.5 text-[11px] font-bold text-rose-300">{t("inbox.cancelRequested")}</span>}
          {isDeletionRequested && <span className="rounded-md bg-red-500/10 border border-red-500/30 px-2 py-0.5 text-[11px] font-bold text-red-400">{t("inbox.deletionRequested")}</span>}
        </div>
        {lead.agent?.name && <span className="text-[11px] text-slate-500 font-mono">{lead.agent.name}{lead.agent.version ? ` v${lead.agent.version}` : ""}</span>}
      </div>

      {isCancelRequested && (
        <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2">
          <span className="text-[11px] text-slate-300 truncate">{t("inbox.reasonPrefix")} {lead.cancelReason || t("inbox.reasonSimpleChange")} {lead.cancelReasonDetail ? `(${lead.cancelReasonDetail})` : ""}</span>
          <Button size="sm" variant="outline" disabled={(cancelMut as any).isPending} onClick={(e) => { e.stopPropagation(); (cancelMut as any).mutate({ id: lead.id }); }} className="h-6 text-[11px] border-rose-500/40 text-rose-300 hover:bg-rose-500/10 shrink-0">
            <XCircle className="w-3 h-3 mr-1" />{t("inbox.confirmCancel")}
          </Button>
        </div>
      )}

      {isDeletionRequested && (
        <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2">
          <span className="text-[11px] text-amber-300 truncate">{t("inbox.deletionNotice")}</span>
          <Button size="sm" variant="outline" disabled={(deletionMut as any).isPending} onClick={(e) => { e.stopPropagation(); (deletionMut as any).mutate({ id: lead.id }); }} className="h-6 text-[11px] border-red-500/40 text-red-300 hover:bg-red-500/10 shrink-0">
            <Trash2 className="w-3 h-3 mr-1" />{t("inbox.destroyMask")}
          </Button>
        </div>
      )}

      {isPending && lead.confirmationToken && (
        <div className="mt-1 flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setShowModal(true); }} className="h-7 text-xs border-amber-500/30 text-amber-300 hover:bg-amber-500/10 flex items-center gap-1">
            <MessageSquare className="w-3 h-3" /><span>{t("agent.createConfirmSms")}</span>
          </Button>
          <a href={`/confirm/${encodeURIComponent(lead.confirmationToken)}`} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="text-slate-400 hover:text-slate-200 inline-flex items-center gap-0.5 text-[11px]">
            <span>{t("inbox.preview")}</span><ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={(e) => e.stopPropagation()}>
          <div className="max-w-sm w-full rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-slate-100 mb-2">{t("agent.confirmSmsTitle")}</h3>
            <p className="text-[11px] text-slate-400 mb-3">{t("inbox.copyPromptDesc")}</p>
            <textarea readOnly value={smsText} rows={4} className="w-full rounded-lg border border-slate-800 bg-slate-950 p-2.5 text-xs text-slate-200 font-mono mb-4 focus:outline-none" />
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setShowModal(false)} className="text-xs">{t("agent.close")}</Button>
              <Button size="sm" onClick={handleCopy} className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1.5">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}<span>{copied ? t("inbox.copied") : t("inbox.copyText")}</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LeadInboxPanel;
