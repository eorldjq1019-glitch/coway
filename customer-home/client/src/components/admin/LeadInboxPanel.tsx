import React, { useState } from "react";
import { useI18n } from "@/lib/i18n/useI18n";
import { Bot, Copy, Check, MessageSquare, ExternalLink, XCircle, Trash2, Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { ConfirmActionDialog } from "./ConfirmActionDialog";
import { CONFIRM_TEXT } from "@/lib/confirmTexts";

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
  const [pendingAction, setPendingAction] = useState<"cancel" | "destroy" | null>(null);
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

  const handleConfirmAction = () => {
    if (pendingAction === "cancel") {
      (cancelMut as any).mutate({ id: lead.id });
    } else if (pendingAction === "destroy") {
      (deletionMut as any).mutate({ id: lead.id });
    }
    setPendingAction(null);
  };

  const dialogProps = pendingAction === "cancel"
    ? { ...CONFIRM_TEXT.inboxCancel, danger: false }
    : pendingAction === "destroy"
    ? { ...CONFIRM_TEXT.inboxDestroy, danger: true }
    : null;

  return (
    <div className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-3 text-xs space-y-2 relative">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          {isAgent && (
            <span className="inline-flex items-center gap-1 rounded-md bg-[var(--admin-accent-glow)] px-2 py-0.5 text-[11px] font-bold text-[var(--admin-accent-text)]">
              <Bot className="w-3 h-3" />{t("agent.badge")}
            </span>
          )}
          {landing && (
            <span className="inline-flex items-center gap-1 rounded-md bg-[var(--admin-card)] border border-[var(--admin-card-border)] px-2 py-0.5 text-[11px] font-medium text-[var(--admin-text-main)]">
              <Megaphone className="w-3 h-3 text-[var(--admin-warning-text)]" />{t("inbox.landingBadge")}
              {landing.landing && <span className="font-mono text-[10px] text-[var(--admin-text-muted)] truncate max-w-[120px]">{landing.landing}</span>}
              {landing.utm_source && <span className="font-mono text-[10px] text-[var(--admin-accent-text)] font-semibold">[{landing.utm_source}]</span>}
            </span>
          )}
          {isPending && <span className="rounded-md bg-[var(--admin-warning-soft)] border border-[var(--admin-warning-border)] px-2 py-0.5 text-[11px] font-medium text-[var(--admin-warning-text)]">{t("agent.pendingConfirmation")}</span>}
          {isConfirmed && <span className="rounded-md bg-[var(--admin-success-soft)] border border-[var(--admin-success-border)] px-2 py-0.5 text-[11px] font-medium text-[var(--admin-success-text)]">{t("agent.confirmed")}</span>}
          {isExpired && <span className="rounded-md bg-[var(--admin-danger-soft)] border border-[var(--admin-danger-border)] px-2 py-0.5 text-[11px] font-medium text-[var(--admin-danger-text)]">{t("agent.expired")}</span>}
          {isCancelRequested && <span className="rounded-md bg-[var(--admin-danger-soft)] border border-[var(--admin-danger-border)] px-2 py-0.5 text-[11px] font-bold text-[var(--admin-danger-text)]">{t("inbox.cancelRequested")}</span>}
          {isDeletionRequested && <span className="rounded-md bg-[var(--admin-danger-soft)] border border-[var(--admin-danger-border)] px-2 py-0.5 text-[11px] font-bold text-[var(--admin-danger-text)]">{t("inbox.deletionRequested")}</span>}
        </div>
        {lead.agent?.name && <span className="text-[11px] text-[var(--admin-text-muted)] font-mono">{lead.agent.name}{lead.agent.version ? ` v${lead.agent.version}` : ""}</span>}
      </div>

      {isCancelRequested && (
        <div className="flex items-center justify-between gap-2 border-t border-[var(--admin-card-border)] pt-2">
          <span className="text-[11px] text-[var(--admin-text-muted)] truncate">{t("inbox.reasonPrefix")} {lead.cancelReason || t("inbox.reasonSimpleChange")} {lead.cancelReasonDetail ? `(${lead.cancelReasonDetail})` : ""}</span>
          <Button size="sm" variant="outline" disabled={(cancelMut as any).isPending} onClick={(e) => { e.stopPropagation(); setPendingAction("cancel"); }} className="h-6 text-[11px] border-[var(--admin-danger-border)] text-[var(--admin-danger-text)] hover:bg-[var(--admin-danger-soft)] shrink-0">
            <XCircle className="w-3 h-3 mr-1" />{t("inbox.confirmCancel")}
          </Button>
        </div>
      )}

      {isDeletionRequested && (
        <div className="flex items-center justify-between gap-2 border-t border-[var(--admin-card-border)] pt-2">
          <span className="text-[11px] text-[var(--admin-warning-text)] truncate">{t("inbox.deletionNotice")}</span>
          <Button size="sm" variant="outline" disabled={(deletionMut as any).isPending} onClick={(e) => { e.stopPropagation(); setPendingAction("destroy"); }} className="h-6 text-[11px] border-[var(--admin-danger-border)] text-[var(--admin-danger-text)] hover:bg-[var(--admin-danger-soft)] shrink-0">
            <Trash2 className="w-3 h-3 mr-1" />{t("inbox.destroyMask")}
          </Button>
        </div>
      )}

      {isPending && lead.confirmationToken && (
        <div className="mt-1 flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setShowModal(true); }} className="h-7 text-xs border-[var(--admin-warning-border)] text-[var(--admin-warning-text)] hover:bg-[var(--admin-warning-soft)] flex items-center gap-1">
            <MessageSquare className="w-3 h-3" /><span>{t("agent.createConfirmSms")}</span>
          </Button>
          <a href={`/confirm/${encodeURIComponent(lead.confirmationToken)}`} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)] inline-flex items-center gap-0.5 text-[11px]">
            <span>{t("inbox.preview")}</span><ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={(e) => e.stopPropagation()}>
          <div className="max-w-sm w-full rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-5 shadow-md">
            <h3 className="text-sm font-bold text-[var(--admin-text-main)] mb-2">{t("agent.confirmSmsTitle")}</h3>
            <p className="text-[11px] text-[var(--admin-text-muted)] mb-3">{t("inbox.copyPromptDesc")}</p>
            <textarea readOnly value={smsText} rows={4} className="w-full rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-2.5 text-xs text-[var(--admin-text-main)] font-mono mb-4 focus:outline-none" />
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setShowModal(false)} className="text-xs">{t("agent.close")}</Button>
              <Button size="sm" onClick={handleCopy} className="bg-[var(--admin-accent)] hover:opacity-90 text-[var(--admin-on-accent)] font-bold text-xs flex items-center gap-1.5">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}<span>{copied ? t("inbox.copied") : t("inbox.copyText")}</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {dialogProps && (
        <ConfirmActionDialog
          open={Boolean(pendingAction)}
          onOpenChange={(open) => { if (!open) setPendingAction(null); }}
          title={dialogProps.title}
          description={dialogProps.description}
          confirmLabel={dialogProps.confirmLabel}
          cancelLabel={CONFIRM_TEXT.cancel}
          danger={dialogProps.danger}
          pending={(cancelMut as any).isPending || (deletionMut as any).isPending}
          onConfirm={handleConfirmAction}
        />
      )}
    </div>
  );
};

export default LeadInboxPanel;
