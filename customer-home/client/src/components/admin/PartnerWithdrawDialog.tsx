import React, { useState, useRef } from "react";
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
import { PARTNER_WITHDRAW_TEXTS } from "@/lib/partnerWithdrawTexts";

export interface PartnerWithdrawDialogProps {
  open: boolean;
  code: string;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export const PartnerWithdrawDialog: React.FC<PartnerWithdrawDialogProps> = ({
  open,
  code,
  onOpenChange,
  onSuccess,
}) => {
  const [reason, setReason] = useState("");
  const submittingRef = useRef(false);
  const utils = trpc.useUtils();
  const withdrawMut = trpc.partnerWithdraw.withdraw.useMutation();

  const isPending = withdrawMut.isPending;
  const isReasonValid = reason.trim().length >= 2;

  const handleOpenChange = (nextOpen: boolean) => {
    if (withdrawMut.isPending || submittingRef.current) return;
    onOpenChange(nextOpen);
    if (!nextOpen) {
      setReason("");
    }
  };

  const handleConfirm = () => {
    if (!isReasonValid || withdrawMut.isPending || submittingRef.current) return;
    submittingRef.current = true;
    withdrawMut.mutate(
      {
        code,
        reason: reason.trim(),
      },
      {
        onSuccess: (data) => {
          submittingRef.current = false;
          if (data?.alreadyWithdrawn) {
            toast.info(PARTNER_WITHDRAW_TEXTS.alreadyWithdrawnToast);
          } else {
            toast.success(PARTNER_WITHDRAW_TEXTS.successToast);
          }
          utils.partnerAdmin.referralCodes.invalidate();
          onOpenChange(false);
          setReason("");
          onSuccess?.();
        },
        onError: (err) => {
          submittingRef.current = false;
          toast.error(err.message || PARTNER_WITHDRAW_TEXTS.errorToast);
        },
      }
    );
  };

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent className="max-w-md bg-[var(--admin-card)] text-[var(--admin-text-main)]">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-base font-bold text-[var(--admin-danger-text)]">
            <AlertTriangle className="h-5 w-5 text-[var(--admin-danger-text)]" />
            <span>{PARTNER_WITHDRAW_TEXTS.dialogTitle}</span>
          </AlertDialogTitle>
          <div className="text-xs font-semibold text-[var(--admin-text-main)]">
            <span>{code}</span>
          </div>
          <AlertDialogDescription className="text-xs leading-relaxed text-[var(--admin-text-muted)]">
            {PARTNER_WITHDRAW_TEXTS.dialogNotice}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-2 py-2">
          <label className="block text-xs font-bold text-[var(--admin-text-main)]">
            {PARTNER_WITHDRAW_TEXTS.reasonLabel}
          </label>
          <textarea
            data-testid="partner-withdraw-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value.slice(0, 200))}
            placeholder={PARTNER_WITHDRAW_TEXTS.reasonPlaceholder}
            rows={3}
            className="w-full resize-none rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-bg)] p-2.5 text-xs text-[var(--admin-text-main)] placeholder:text-[var(--admin-text-muted)] focus:border-[var(--admin-accent)] focus:outline-none"
          />
        </div>

        <AlertDialogFooter className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => handleOpenChange(false)}
            disabled={withdrawMut.isPending}
            className="rounded-xl border border-[var(--admin-card-border)] px-4 py-2 text-xs font-medium text-[var(--admin-text-muted)] hover:bg-[var(--admin-bg)] disabled:opacity-50"
          >
            {PARTNER_WITHDRAW_TEXTS.cancelButton}
          </button>
          <button
            type="button"
            data-testid="partner-withdraw-confirm-btn"
            disabled={!isReasonValid || withdrawMut.isPending}
            onClick={handleConfirm}
            className="flex items-center gap-1.5 rounded-xl bg-[var(--admin-danger)] px-4 py-2 text-xs font-bold text-[var(--admin-on-accent)] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            <span>
              {isPending
                ? PARTNER_WITHDRAW_TEXTS.confirmingButton
                : PARTNER_WITHDRAW_TEXTS.confirmButton}
            </span>
          </button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
