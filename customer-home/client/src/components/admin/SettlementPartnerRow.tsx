import React, { useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { type SettlementStatus } from "../../../../shared/settlementStatus";
import { type PartnerSettlementRow } from "@/lib/confirmTexts";
import { PARTNER_OPS_TEXT } from "@/lib/partnerOpsText";
import { SETTLEMENT_REWARD_TEXT } from "@/lib/settlementRewardTexts";
import { canConfirmRow, canTogglePaid, isReasonValid } from "@/lib/settlementRewardLogic";
import { ConfirmActionDialog } from "./ConfirmActionDialog";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";

export interface SettlementPartnerRowProps {
  row: PartnerSettlementRow;
  monthStatus: SettlementStatus;
  role?: string | null;
  yearMonth: string;
  onConfirm: (partnerId: string) => void;
  busy?: boolean;
}

export const SettlementPartnerRow: React.FC<SettlementPartnerRowProps> = ({
  row,
  monthStatus,
  role,
  yearMonth,
  onConfirm,
  busy = false,
}) => {
  const [showConfirmPaid, setShowConfirmPaid] = useState(false);
  const [showCancelPaid, setShowCancelPaid] = useState(false);
  const [reason, setReason] = useState("");

  const utils = trpc.useUtils();
  const setPartnerPaidMutation = trpc.rewardSettlement.setPartnerPaid.useMutation({
    onSuccess: () => {
      utils.partnerSettlement.listForMonth.invalidate();
      toast.success(SETTLEMENT_REWARD_TEXT.paidComplete);
    },
    onError: (err: any) => toast.error(err?.message || SETTLEMENT_REWARD_TEXT.paidFail),
  });

  const isConfirmed = Boolean(row.confirmedAt) || row.rewardStatus === "confirmed" || row.rewardStatus === "paid" || monthStatus === "confirmed" || monthStatus === "paid";
  const isPaid = row.rewardStatus === "paid" || Boolean(row.paidAt);
  const toggleAllowed = canTogglePaid(role, monthStatus, row.rewardStatus);

  return (
    <div className="flex flex-wrap gap-2 items-center justify-between p-2 rounded bg-[var(--admin-card)] text-xs">
      <div className="flex items-center gap-2">
        <span className="font-semibold text-[var(--admin-text-main)]">{row.name}</span>
        <span className="text-[11px] font-mono text-[var(--admin-text-muted)]">({row.code})</span>
        {row.unmapped && (
          <span
            title={SETTLEMENT_REWARD_TEXT.unmappedTitle}
            className="text-[11px] px-1.5 py-0.5 rounded bg-[var(--admin-danger-soft)] text-[var(--admin-danger-text)] font-bold"
          >
            {SETTLEMENT_REWARD_TEXT.unmapped}
          </span>
        )}
        {Boolean(row.lostStageCount && row.lostStageCount > 0) && (
          <span className="text-[11px] px-1.5 py-0.5 rounded bg-[var(--admin-warning-soft)] text-[var(--admin-warning-text)] font-semibold">
            {SETTLEMENT_REWARD_TEXT.lostWarning(row.lostStageCount || 0)}
          </span>
        )}
      </div>

      <div className="flex items-center gap-3 whitespace-nowrap">
        <span className="text-[var(--admin-text-muted)] text-[11px]">
          {SETTLEMENT_REWARD_TEXT.contract} {row.contracts} · {SETTLEMENT_REWARD_TEXT.referral} {row.referrals}
        </span>
        <span className="font-mono text-[var(--admin-success-text)] font-bold">
          {!row.confirmedAt && !row.net ? PARTNER_OPS_TEXT.beforeConfirm : `${row.net.toLocaleString()}원`}
        </span>
        <span className={`text-[11px] px-2 py-0.5 rounded font-medium ${
          isPaid ? "bg-[var(--admin-success-soft)] text-[var(--admin-success-text)]" :
          isConfirmed ? "bg-[var(--admin-accent-glow)] text-[var(--admin-accent-text)]" :
          "bg-[var(--admin-card)] text-[var(--admin-text-muted)] border border-[var(--admin-card-border)]"
        }`}>
          {isPaid ? SETTLEMENT_REWARD_TEXT.statusLabel.paid :
           isConfirmed ? SETTLEMENT_REWARD_TEXT.statusLabel.confirmed :
           SETTLEMENT_REWARD_TEXT.statusLabel.approved}
        </span>

        {toggleAllowed ? (
          <label className="flex items-center gap-1.5 text-[11px] cursor-pointer text-[var(--admin-text-main)] font-medium">
            <input
              type="checkbox"
              checked={isPaid}
              onChange={(e) => {
                if (e.target.checked) setShowConfirmPaid(true);
                else setShowCancelPaid(true);
              }}
              disabled={setPartnerPaidMutation?.isPending}
              className="h-3.5 w-3.5 rounded border-[var(--admin-card-border)]"
            />
            {SETTLEMENT_REWARD_TEXT.paidComplete}
          </label>
        ) : canConfirmRow(monthStatus, row.rewardStatus) ? (
          <button
            type="button"
            onClick={() => onConfirm(row.partnerId)}
            disabled={busy}
            className="rounded-lg bg-[var(--admin-accent)] px-2.5 py-1 text-[11px] font-bold text-[var(--admin-on-accent)] hover:opacity-90 disabled:opacity-40"
          >
            {SETTLEMENT_REWARD_TEXT.confirm}
          </button>
        ) : isConfirmed ? (
          <button
            type="button"
            disabled
            className="rounded-lg bg-[var(--admin-accent)] px-2.5 py-1 text-[11px] font-bold text-[var(--admin-on-accent)] opacity-40 cursor-not-allowed"
          >
            {SETTLEMENT_REWARD_TEXT.confirmed}
          </button>
        ) : null}
      </div>

      <ConfirmActionDialog
        open={showConfirmPaid}
        onOpenChange={setShowConfirmPaid}
        title={SETTLEMENT_REWARD_TEXT.dialogs.togglePaidOn.title}
        description={SETTLEMENT_REWARD_TEXT.dialogs.togglePaidOn.description}
        confirmLabel={SETTLEMENT_REWARD_TEXT.dialogs.togglePaidOn.confirmLabel}
        cancelLabel={SETTLEMENT_REWARD_TEXT.cancel}
        pending={setPartnerPaidMutation?.isPending}
        onConfirm={() => {
          setPartnerPaidMutation?.mutate?.({ yearMonth, partnerId: row.partnerId, paid: true });
          setShowConfirmPaid(false);
        }}
      />

      <AlertDialog open={showCancelPaid} onOpenChange={setShowCancelPaid}>
        <AlertDialogContent style={{ maxWidth: "440px" }}>
          <AlertDialogHeader>
            <AlertDialogTitle style={{ color: "var(--admin-text-main)" }}>
              {SETTLEMENT_REWARD_TEXT.dialogs.togglePaidOff.title}
            </AlertDialogTitle>
            <AlertDialogDescription style={{ color: "var(--admin-text-muted)" }}>
              {SETTLEMENT_REWARD_TEXT.dialogs.togglePaidOff.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-2">
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={SETTLEMENT_REWARD_TEXT.reasonPlaceholder}
              className="w-full rounded border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-2 text-xs text-[var(--admin-text-main)]"
              rows={3}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setShowCancelPaid(false)} disabled={setPartnerPaidMutation?.isPending}>
              {SETTLEMENT_REWARD_TEXT.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              data-testid="confirm-action-ok"
              disabled={!isReasonValid(reason) || setPartnerPaidMutation?.isPending}
              onClick={() => {
                setPartnerPaidMutation?.mutate?.({ yearMonth, partnerId: row.partnerId, paid: false, reason: reason.trim() });
                setShowCancelPaid(false);
                setReason("");
              }}
              style={{ backgroundColor: "var(--admin-danger)", color: "var(--admin-on-accent, #ffffff)" }}
            >
              {SETTLEMENT_REWARD_TEXT.dialogs.togglePaidOff.confirmLabel}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
