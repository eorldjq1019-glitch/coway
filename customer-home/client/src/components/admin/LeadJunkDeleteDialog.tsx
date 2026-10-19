import React, { useState } from "react";
import { toast } from "sonner";
import { Loader2, AlertTriangle } from "lucide-react";
import { trpc } from "../../lib/trpc";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
} from "@/components/ui/alert-dialog";
import { LEAD_JUNK_TEXTS, type LeadJunkReason } from "@/lib/leadJunkTexts";

export interface LeadJunkDeleteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedIds: string[];
  onDeleted?: () => void;
}

const REASONS: Array<{ value: LeadJunkReason; label: string }> = [
  { value: "test", label: LEAD_JUNK_TEXTS.reasonTest },
  { value: "spam", label: LEAD_JUNK_TEXTS.reasonSpam },
  { value: "duplicate", label: LEAD_JUNK_TEXTS.reasonDuplicate },
];

export const LeadJunkDeleteDialog: React.FC<LeadJunkDeleteDialogProps> = ({
  open,
  onOpenChange,
  selectedIds,
  onDeleted,
}) => {
  const [reason, setReason] = useState<LeadJunkReason | "">("");
  const [memo, setMemo] = useState<string>("");
  const utils = trpc.useUtils();
  const junkMut = trpc.leadJunk.remove.useMutation();

  const handleOpenChange = (nextOpen: boolean) => {
    if (junkMut.isPending) return;
    onOpenChange(nextOpen);
    if (!nextOpen) {
      setReason("");
      setMemo("");
    }
  };

  const handleConfirm = () => {
    if (!reason || junkMut.isPending) return;
    junkMut.mutate(
      {
        ids: selectedIds,
        reason,
        memo: memo.trim() ? memo.trim() : undefined,
      },
      {
        onSuccess: (data) => {
          toast.success(LEAD_JUNK_TEXTS.resultToast(data.removed, data.kept));
          utils.consultations.invalidate();
          utils.leadSearch.invalidate();
          utils.adminOps.consultationRequests.invalidate();
          utils.leadInbox.invalidate();
          onOpenChange(false);
          setReason("");
          setMemo("");
          onDeleted?.();
        },
        onError: (err) => {
          toast.error(err.message || LEAD_JUNK_TEXTS.errorToast);
        },
      }
    );
  };

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent className="max-w-md bg-[var(--admin-card)] text-[var(--admin-text-main)]">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-base font-bold text-[var(--admin-danger,#ef4444)]">
            <AlertTriangle className="h-5 w-5 text-[var(--admin-danger,#ef4444)]" />
            <span>{LEAD_JUNK_TEXTS.dialogTitle}</span>
          </AlertDialogTitle>
          <AlertDialogDescription className="text-xs leading-relaxed text-[var(--admin-text-muted)]">
            {LEAD_JUNK_TEXTS.warningNotice}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <span className="text-xs font-bold text-[var(--admin-text-main)]">
              {LEAD_JUNK_TEXTS.reasonLabel}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {REASONS.map((r) => (
                <label
                  key={r.value}
                  className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border p-2 text-xs font-medium transition-colors ${
                    reason === r.value
                      ? "border-[var(--admin-danger,#ef4444)] bg-[var(--admin-danger-soft,#fef2f2)] text-[var(--admin-danger,#ef4444)]"
                      : "border-[var(--admin-card-border)] bg-[var(--admin-bg)] text-[var(--admin-text-main)] hover:bg-[var(--admin-card-border)]"
                  }`}
                >
                  <input
                    type="radio"
                    name="junkReason"
                    value={r.value}
                    checked={reason === r.value}
                    onChange={() => setReason(r.value)}
                    className="sr-only"
                  />
                  <span>{r.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-bold text-[var(--admin-text-main)]">
              {LEAD_JUNK_TEXTS.memoLabel}
            </span>
            <textarea
              value={memo}
              onChange={(e) => setMemo(e.target.value.slice(0, 200))}
              placeholder={LEAD_JUNK_TEXTS.memoPlaceholder}
              rows={2}
              className="w-full resize-none rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-bg)] p-2.5 text-xs text-[var(--admin-text-main)] placeholder:text-[var(--admin-text-muted)] focus:border-[var(--admin-accent)] focus:outline-none"
            />
          </div>
        </div>

        <AlertDialogFooter className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => handleOpenChange(false)}
            disabled={junkMut.isPending}
            className="rounded-xl border border-[var(--admin-card-border)] px-4 py-2 text-xs font-medium text-[var(--admin-text-muted)] hover:bg-[var(--admin-bg)] disabled:opacity-50"
          >
            {LEAD_JUNK_TEXTS.cancelButton}
          </button>
          <button
            type="button"
            data-testid="lead-junk-confirm-btn"
            disabled={!reason || junkMut.isPending}
            onClick={handleConfirm}
            className="flex items-center gap-1.5 rounded-xl bg-[var(--admin-danger,#ef4444)] px-4 py-2 text-xs font-bold text-[var(--admin-on-accent,#ffffff)] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {junkMut.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            <span>{LEAD_JUNK_TEXTS.confirmButton(selectedIds.length)}</span>
          </button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
