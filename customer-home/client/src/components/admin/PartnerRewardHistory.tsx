import React, { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { SETTLEMENT_REWARD_TEXT } from "@/lib/settlementRewardTexts";
import { isTeamLeaderOrAbove, isReasonValid, recentMonths } from "@/lib/settlementRewardLogic";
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

export interface PartnerRewardHistoryProps {
  partnerId: string;
  className?: string;
}

export const PartnerRewardHistory: React.FC<PartnerRewardHistoryProps> = ({
  partnerId,
  className = "",
}) => {
  const meQuery = trpc.admin?.me?.useQuery?.() ?? { data: null };
  const isTeam = isTeamLeaderOrAbove(meQuery.data?.role);

  const [expandedMonths, setExpandedMonths] = useState<Record<string, boolean>>({});
  const [cancelTarget, setCancelTarget] = useState<{ consultationId: string } | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  const utils = trpc.useUtils?.();
  const months = recentMonths(new Date(), 6);
  const historyQuery = trpc.rewardSettlement?.partnerHistory?.useQuery?.({ partnerId, months }) ?? { data: [] };
  const historyList: any[] = historyQuery.data ?? [];

  const cancelMutation = trpc.rewardSettlement?.cancelConfirmed?.useMutation?.({
    onSuccess: () => {
      utils?.rewardSettlement?.partnerHistory?.invalidate?.();
      toast.success(SETTLEMENT_REWARD_TEXT.cancelConfirmedSuccess);
    },
    onError: (err: any) => toast.error(err?.message || SETTLEMENT_REWARD_TEXT.reason),
  });

  const toggleMonth = (ym: string) => {
    setExpandedMonths((prev) => ({ ...prev, [ym]: !prev[ym] }));
  };

  return (
    <div className={`rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-3 text-xs text-[var(--admin-text-main)] space-y-2 mb-3 ${className}`}>
      <div className="flex items-center justify-between border-b border-[var(--admin-card-border)] pb-1.5">
        <h5 className="text-[11px] font-bold text-[var(--admin-text-main)]">{SETTLEMENT_REWARD_TEXT.recent6Months}</h5>
      </div>

      <div className="space-y-1">
        {historyList.map((row: any) => {
          const isNone = row.status === "none";
          const isExpanded = Boolean(expandedMonths[row.yearMonth]);
          const canCancelRow = isTeam && (row.status === "confirmed" || row.status === "paid");
          const items: any[] = row.items ?? [];

          return (
            <div key={row.yearMonth} className="rounded border border-[var(--admin-card-border)] bg-[var(--admin-card)] overflow-hidden">
              <div
                onClick={() => !isNone && items.length > 0 && toggleMonth(row.yearMonth)}
                className={`flex items-center justify-between p-2 text-[11px] ${!isNone && items.length > 0 ? "cursor-pointer hover:bg-[var(--admin-card-border)]" : ""}`}
              >
                <div className="flex items-center gap-2 font-mono">
                  <span className="font-semibold text-[var(--admin-text-main)]">{row.yearMonth}</span>
                  {!isNone && items.length > 0 && (
                    <span className="text-[var(--admin-text-muted)]">
                      {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  <span className="text-[var(--admin-text-muted)]">
                    {SETTLEMENT_REWARD_TEXT.contract} {row.contracts ?? 0} · {SETTLEMENT_REWARD_TEXT.referral} {row.referrals ?? 0}
                  </span>
                  <span className="font-mono text-[var(--admin-text-main)] font-semibold">
                    {(row.grossAmount ?? 0).toLocaleString()}원
                  </span>
                  <span className={`px-1.5 py-0.5 rounded text-[11px] font-medium ${
                    row.status === "paid" ? "bg-[var(--admin-success-soft)] text-[var(--admin-success-text)]" :
                    row.status === "confirmed" ? "bg-[var(--admin-accent-glow)] text-[var(--admin-accent-text)]" :
                    row.status === "approved" ? "bg-[var(--admin-warning-soft)] text-[var(--admin-warning-text)]" :
                    "bg-[var(--admin-card)] text-[var(--admin-text-muted)] border border-[var(--admin-card-border)]"
                  }`}>
                    {isNone ? SETTLEMENT_REWARD_TEXT.noHistory :
                     row.status === "paid" ? SETTLEMENT_REWARD_TEXT.statusLabel.paid :
                     row.status === "confirmed" ? SETTLEMENT_REWARD_TEXT.statusLabel.confirmed :
                     SETTLEMENT_REWARD_TEXT.statusLabel.approved}
                  </span>
                </div>
              </div>

              {isExpanded && items.length > 0 && (
                <div className="border-t border-[var(--admin-card-border)] bg-[var(--admin-card)] p-2 space-y-1.5">
                  {items.map((item: any) => (
                    <div key={item.consultationId} className="flex items-center justify-between text-[11px] p-1.5 rounded bg-[var(--admin-card)] border border-[var(--admin-card-border)]">
                      <div className="flex items-center gap-2">
                        <span className="px-1.5 py-0.5 rounded bg-[var(--admin-card-border)] font-medium">
                          {item.track === "referral" ? SETTLEMENT_REWARD_TEXT.trackName.referral : SETTLEMENT_REWARD_TEXT.trackName.contract}
                        </span>
                        <span className="font-mono text-[var(--admin-text-muted)]">#{item.contractNoLast4 ?? "-"}</span>
                        <span className="text-[var(--admin-text-muted)]">{item.contractDate ?? "-"}</span>
                      </div>

                      {canCancelRow && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCancelTarget({ consultationId: item.consultationId });
                            setCancelReason("");
                          }}
                          disabled={cancelMutation?.isPending}
                          className="rounded px-2 py-0.5 text-[11px] font-bold text-[var(--admin-danger-text)] hover:bg-[var(--admin-danger-soft)] disabled:opacity-40"
                        >
                          {SETTLEMENT_REWARD_TEXT.cancelContract}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <AlertDialog open={Boolean(cancelTarget)} onOpenChange={(open) => { if (!open) setCancelTarget(null); }}>
        <AlertDialogContent style={{ maxWidth: "440px" }}>
          <AlertDialogHeader>
            <AlertDialogTitle style={{ color: "var(--admin-text-main)" }}>
              {SETTLEMENT_REWARD_TEXT.dialogs.cancelConfirmed.title}
            </AlertDialogTitle>
            <AlertDialogDescription style={{ color: "var(--admin-text-muted)" }}>
              {SETTLEMENT_REWARD_TEXT.dialogs.cancelConfirmed.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-2">
            <label className="text-[11px] text-[var(--admin-text-muted)] block mb-1">{SETTLEMENT_REWARD_TEXT.cancelContractReason}</label>
            <textarea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder={SETTLEMENT_REWARD_TEXT.reasonPlaceholder}
              className="w-full rounded border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-2 text-xs text-[var(--admin-text-main)]"
              rows={2}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setCancelTarget(null)} disabled={cancelMutation?.isPending}>
              {SETTLEMENT_REWARD_TEXT.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              data-testid="confirm-action-ok"
              disabled={!isReasonValid(cancelReason) || cancelMutation?.isPending}
              onClick={() => {
                if (!cancelTarget) return;
                cancelMutation?.mutate?.({ consultationId: cancelTarget.consultationId, reason: cancelReason.trim() });
                setCancelTarget(null);
              }}
              style={{ backgroundColor: "var(--admin-danger)", color: "var(--admin-on-accent, #ffffff)" }}
            >
              {SETTLEMENT_REWARD_TEXT.cancelContract}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
