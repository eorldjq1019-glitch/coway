import React, { useState } from "react";
import { AlertCircle, CheckCircle2, ShieldAlert, XCircle, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/useI18n";

export interface PortalCustomerActionsProps {
  token: string;
  status: string;
  deletionRequestedAt?: any;
  onCancel: (reason: string, reasonDetail?: string) => Promise<any>;
  onDeletion: (reason?: string) => Promise<any>;
  isCancelPending?: boolean;
  isDeletionPending?: boolean;
}

export const PortalCustomerActions: React.FC<PortalCustomerActionsProps> = ({
  status,
  deletionRequestedAt,
  onCancel,
  onDeletion,
  isCancelPending = false,
  isDeletionPending = false,
}) => {
  const { t } = useI18n();
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showDeletionModal, setShowDeletionModal] = useState(false);
  const [cancelReason, setCancelReason] = useState("simple_change_of_mind");
  const [cancelDetail, setCancelDetail] = useState("");
  const [deletionReason, setDeletionReason] = useState("");
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const isCancelRequested = status === "cancel_requested";
  const isCancelled = status === "cancelled";
  const isCompleted = ["installed", "completed"].includes(status);

  const handleCancelSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await onCancel(cancelReason, cancelDetail.trim() || undefined);
      setShowCancelModal(false);
      setFeedbackMsg(t("portal.cancelSuccess"));
    } catch {}
  };

  const handleDeletionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await onDeletion(deletionReason.trim() || undefined);
      setShowDeletionModal(false);
      setFeedbackMsg(t("portal.deletionSuccess"));
    } catch {}
  };

  return (
    <div className="rounded-xl border border-slate-700/60 bg-slate-900/40 p-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <span className="font-semibold text-slate-300">{t("portal.actionsTitle")}</span>
        <div className="flex items-center gap-2">
          {isCancelRequested && (
            <span className="rounded bg-rose-500/20 border border-rose-500/40 px-2 py-0.5 text-[11px] font-bold text-rose-300">
              {t("portal.cancelRequested")}
            </span>
          )}
          {deletionRequestedAt && (
            <span className="rounded bg-red-500/20 border border-red-500/40 px-2 py-0.5 text-[11px] font-bold text-red-400">
              {t("portal.deletionRequested")}
            </span>
          )}
        </div>
      </div>

      {feedbackMsg && (
        <div className="mt-3 flex items-center gap-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-2.5 text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedbackMsg}</span>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {!isCancelled && !isCancelRequested && (
          <Button
            size="sm"
            variant="outline"
            disabled={isCompleted || isCancelPending}
            onClick={() => setShowCancelModal(true)}
            className="h-8 border-rose-500/30 text-rose-300 hover:bg-rose-500/10 text-xs"
          >
            <XCircle className="mr-1 h-3.5 w-3.5" />
            {t("portal.cancel")}
          </Button>
        )}

        {!deletionRequestedAt && (
          <Button
            size="sm"
            variant="outline"
            disabled={isDeletionPending}
            onClick={() => setShowDeletionModal(true)}
            className="h-8 border-slate-600 text-slate-300 hover:bg-slate-800 text-xs"
          >
            <Trash2 className="mr-1 h-3.5 w-3.5" />
            {t("portal.deletion")}
          </Button>
        )}
      </div>

      {showCancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form onSubmit={handleCancelSubmit} className="w-full max-w-sm rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-rose-400" />
              {t("portal.cancel")}
            </h3>
            <p className="mt-1 text-[11px] text-slate-400">
              {t("portal.cancelReasonPrompt")}
            </p>
            <div className="mt-3 space-y-2 text-xs">
              {[
                { id: "simple_change_of_mind", label: t("portal.cancelReasonSimple") },
                { id: "price_burden", label: t("portal.cancelReasonPrice") },
                { id: "chose_other_product", label: t("portal.cancelReasonOtherProduct") },
                { id: "other", label: t("portal.cancelReasonOther") },
              ].map((opt) => (
                <label key={opt.id} className="flex items-center gap-2 text-slate-300 cursor-pointer">
                  <input
                    type="radio"
                    name="cancelReason"
                    value={opt.id}
                    checked={cancelReason === opt.id}
                    onChange={(e) => setCancelReason(e.target.value)}
                    className="accent-rose-500"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
              <input
                type="text"
                maxLength={100}
                placeholder={t("portal.cancelDetailPlaceholder")}
                value={cancelDetail}
                onChange={(e) => setCancelDetail(e.target.value)}
                className="w-full rounded-md border border-slate-700 bg-slate-800 p-2 text-xs text-slate-200"
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button type="button" size="sm" variant="ghost" onClick={() => setShowCancelModal(false)}>
                {t("portal.close")}
              </Button>
              <Button type="submit" size="sm" disabled={isCancelPending} className="bg-rose-600 hover:bg-rose-700 text-white">
                {t("portal.cancelConfirm")}
              </Button>
            </div>
          </form>
        </div>
      )}

      {showDeletionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form onSubmit={handleDeletionSubmit} className="w-full max-w-sm rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-amber-400" />
              {t("portal.deletion")}
            </h3>
            <p className="mt-2 text-[11px] leading-relaxed text-amber-300/90 bg-amber-500/10 border border-amber-500/20 p-2 rounded">
              {t("portal.deletionNotice")}
            </p>
            <div className="mt-3">
              <input
                type="text"
                maxLength={100}
                placeholder={t("portal.deletionReasonPlaceholder")}
                value={deletionReason}
                onChange={(e) => setDeletionReason(e.target.value)}
                className="w-full rounded-md border border-slate-700 bg-slate-800 p-2 text-xs text-slate-200"
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button type="button" size="sm" variant="ghost" onClick={() => setShowDeletionModal(false)}>
                {t("portal.close")}
              </Button>
              <Button type="submit" size="sm" disabled={isDeletionPending} className="bg-red-600 hover:bg-red-700 text-white">
                {t("portal.deletionConfirm")}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
