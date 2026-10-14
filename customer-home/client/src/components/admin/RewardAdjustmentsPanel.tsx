import React, { useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { currentYearMonthKst } from "../../../../shared/settlementStatus";
import { SETTLEMENT_REWARD_TEXT } from "@/lib/settlementRewardTexts";
import { isRepresentativeRole, isTeamLeaderOrAbove, isReasonValid } from "@/lib/settlementRewardLogic";
import { fmtKst } from "@/lib/adminDate";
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

export interface RewardAdjustmentsPanelProps {
  className?: string;
}

export const RewardAdjustmentsPanel: React.FC<RewardAdjustmentsPanelProps> = ({ className = "" }) => {
  const meQuery = trpc.admin?.me?.useQuery?.() ?? { data: null };
  const role = meQuery.data?.role;
  const isTeam = isTeamLeaderOrAbove(role);
  const isRep = isRepresentativeRole(role);

  const [applyTarget, setApplyTarget] = useState<any | null>(null);
  const [applyMonth, setApplyMonth] = useState(currentYearMonthKst());
  const [applyReason, setApplyReason] = useState("");

  const [waiveTarget, setWaiveTarget] = useState<any | null>(null);
  const [waiveReason, setWaiveReason] = useState("");

  const utils = trpc.useUtils?.();
  const adjustmentsQuery = trpc.rewardSettlement?.listAdjustments?.useQuery?.({ status: "candidate" }) ?? { data: [] };
  const items: any[] = adjustmentsQuery.data ?? [];

  const resolveMutation = trpc.rewardSettlement?.resolveAdjustment?.useMutation?.({
    onSuccess: (_, vars: any) => {
      utils?.rewardSettlement?.listAdjustments?.invalidate?.();
      toast.success(vars.action === "apply" ? SETTLEMENT_REWARD_TEXT.applySuccess : SETTLEMENT_REWARD_TEXT.waiveSuccess);
    },
    onError: (err: any) => toast.error(err?.message || SETTLEMENT_REWARD_TEXT.reason),
  });

  if (!isTeam) return null;

  return (
    <div className={`rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-4 text-xs text-[var(--admin-text-main)] space-y-3 ${className}`}>
      <div className="flex items-center justify-between border-b border-[var(--admin-card-border)] pb-2">
        <h4 className="text-sm font-bold text-[var(--admin-text-main)]">{SETTLEMENT_REWARD_TEXT.deductionCandidate}</h4>
        <span className="text-[11px] font-mono text-[var(--admin-text-muted)]">{items.length}</span>
      </div>

      {items.length === 0 ? (
        <div className="py-4 text-center text-xs text-[var(--admin-text-muted)]">
          {SETTLEMENT_REWARD_TEXT.noDeductions}
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((item: any) => (
            <div key={item.consultationId} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded bg-[var(--admin-card)] border border-[var(--admin-card-border)] text-xs">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[var(--admin-text-main)] font-mono">{item.partnerCode}</span>
                  <span className="font-mono text-[var(--admin-danger-text)] font-bold">{item.amount?.toLocaleString()}원</span>
                  {item.sourceSettlementId && (
                    <span className="text-[11px] font-mono text-[var(--admin-text-muted)]">({item.sourceSettlementId})</span>
                  )}
                </div>
                <div className="text-[11px] text-[var(--admin-text-muted)] flex items-center gap-2">
                  <span>{item.reason}</span>
                  <span>·</span>
                  <time>{fmtKst(item.createdAt, { dateStyle: "short" })}</time>
                </div>
              </div>

              {isRep && (
                <div className="flex items-center gap-1.5 self-end sm:self-auto">
                  <button
                    type="button"
                    onClick={() => { setApplyTarget(item); setApplyMonth(currentYearMonthKst()); setApplyReason(""); }}
                    disabled={resolveMutation?.isPending}
                    className="rounded-lg bg-[var(--admin-danger)] px-2.5 py-1 text-[11px] font-bold text-[var(--admin-on-accent)] hover:opacity-90 disabled:opacity-40"
                  >
                    {SETTLEMENT_REWARD_TEXT.applyDeduction}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setWaiveTarget(item); setWaiveReason(""); }}
                    disabled={resolveMutation?.isPending}
                    className="rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-2.5 py-1 text-[11px] font-medium text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)] disabled:opacity-40"
                  >
                    {SETTLEMENT_REWARD_TEXT.waiveDeduction}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <AlertDialog open={Boolean(applyTarget)} onOpenChange={(open) => { if (!open) setApplyTarget(null); }}>
        <AlertDialogContent style={{ maxWidth: "440px" }}>
          <AlertDialogHeader>
            <AlertDialogTitle style={{ color: "var(--admin-text-main)" }}>
              {SETTLEMENT_REWARD_TEXT.dialogs.applyAdjustment.title}
            </AlertDialogTitle>
            <AlertDialogDescription style={{ color: "var(--admin-text-muted)" }}>
              {SETTLEMENT_REWARD_TEXT.dialogs.applyAdjustment.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2 py-2">
            <div>
              <label className="text-[11px] text-[var(--admin-text-muted)] block mb-1">{SETTLEMENT_REWARD_TEXT.targetMonth}</label>
              <input
                type="month"
                value={applyMonth}
                onChange={(e) => setApplyMonth(e.target.value)}
                className="w-full rounded border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-2.5 py-1 text-xs text-[var(--admin-text-main)] font-mono"
              />
            </div>
            <div>
              <label className="text-[11px] text-[var(--admin-text-muted)] block mb-1">{SETTLEMENT_REWARD_TEXT.reason}</label>
              <textarea
                value={applyReason}
                onChange={(e) => setApplyReason(e.target.value)}
                placeholder={SETTLEMENT_REWARD_TEXT.reasonPlaceholder}
                className="w-full rounded border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-2 text-xs text-[var(--admin-text-main)]"
                rows={2}
              />
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setApplyTarget(null)} disabled={resolveMutation?.isPending}>
              {SETTLEMENT_REWARD_TEXT.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              data-testid="confirm-action-ok"
              disabled={!isReasonValid(applyReason) || resolveMutation?.isPending}
              onClick={() => {
                resolveMutation?.mutate?.({ consultationId: applyTarget.consultationId, action: "apply", applyMonth, reason: applyReason.trim() });
                setApplyTarget(null);
              }}
              style={{ backgroundColor: "var(--admin-danger)", color: "var(--admin-on-accent, #ffffff)" }}
            >
              {SETTLEMENT_REWARD_TEXT.applyDeduction}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={Boolean(waiveTarget)} onOpenChange={(open) => { if (!open) setWaiveTarget(null); }}>
        <AlertDialogContent style={{ maxWidth: "440px" }}>
          <AlertDialogHeader>
            <AlertDialogTitle style={{ color: "var(--admin-text-main)" }}>
              {SETTLEMENT_REWARD_TEXT.dialogs.waiveAdjustment.title}
            </AlertDialogTitle>
            <AlertDialogDescription style={{ color: "var(--admin-text-muted)" }}>
              {SETTLEMENT_REWARD_TEXT.dialogs.waiveAdjustment.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-2">
            <label className="text-[11px] text-[var(--admin-text-muted)] block mb-1">{SETTLEMENT_REWARD_TEXT.reason}</label>
            <textarea
              value={waiveReason}
              onChange={(e) => setWaiveReason(e.target.value)}
              placeholder={SETTLEMENT_REWARD_TEXT.reasonPlaceholder}
              className="w-full rounded border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-2 text-xs text-[var(--admin-text-main)]"
              rows={2}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setWaiveTarget(null)} disabled={resolveMutation?.isPending}>
              {SETTLEMENT_REWARD_TEXT.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              data-testid="confirm-action-ok"
              disabled={!isReasonValid(waiveReason) || resolveMutation?.isPending}
              onClick={() => {
                resolveMutation?.mutate?.({ consultationId: waiveTarget.consultationId, action: "waive", reason: waiveReason.trim() });
                setWaiveTarget(null);
              }}
            >
              {SETTLEMENT_REWARD_TEXT.waiveDeduction}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
