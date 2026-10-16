import React, { useState, useRef } from "react";
import { DollarSign, CheckCircle2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { currentYearMonthKst, settlementStatusLabel, canConfirmAll, canMarkPaid, type SettlementStatus } from "../../../../shared/settlementStatus";
import { ConfirmActionDialog } from "./ConfirmActionDialog";
import { CONFIRM_TEXT, calculateSettlementSummary, getSettlementDialogProps, getSettlementSummaryCards, normalizePartners, type PartnerSettlementRow, type PendingSettlementAction } from "@/lib/confirmTexts";
import { SettlementPartnerRow } from "./SettlementPartnerRow";
import { SETTLEMENT_REWARD_TEXT } from "@/lib/settlementRewardTexts";

export { type PartnerSettlementRow };

export interface SettlementBoardProps {
  className?: string;
  initialYearMonth?: string;
}

export const SettlementBoard: React.FC<SettlementBoardProps> = ({ className = "", initialYearMonth }) => {
  const { t } = useI18n();
  const [yearMonth, setYearMonth] = useState(initialYearMonth ?? currentYearMonthKst());
  const [confirmProgress, setConfirmProgress] = useState<{ done: number; total: number } | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingSettlementAction>(null);
  const idempotencyKeysRef = useRef<Record<string, string>>({});
  const getIdKey = (k: string) => (idempotencyKeysRef.current[k] ??= `${k}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const clearIdKey = (k: string) => { delete idempotencyKeysRef.current[k]; };

  const meQuery = trpc.admin?.me?.useQuery?.() ?? { data: null };
  const role = meQuery.data?.role;

  const query = trpc.partnerSettlement.listForMonth.useQuery({ yearMonth });
  const rawData = Array.isArray(query.data) ? query.data : (query.data?.items ?? []);
  const status: SettlementStatus = (!Array.isArray(query.data) && query.data?.status) ? query.data.status : "closed";
  const partners = normalizePartners(rawData);

  const closeMutation = trpc.partnerSettlement.close.useMutation({
    onSuccess: () => { clearIdKey(`close:${yearMonth}`); query.refetch?.(); toast.success(`${yearMonth} 정산이 마감(집계)되었습니다.`); },
    onError: (err) => toast.error(err.message || "마감 실패"),
  });
  const confirmMutation = trpc.partnerSettlement.confirm.useMutation({
    onSuccess: (_data, variables) => {
      const targetKey = variables?.partnerId ? `confirm:${variables.yearMonth}:${variables.partnerId}` : `confirm:${variables.yearMonth}:all`;
      clearIdKey(targetKey);
      query.refetch?.(); toast.success(`${variables?.yearMonth ?? yearMonth} 정산이 확정되었습니다.`);
    },
    onError: (err) => toast.error(err.message || "확정 실패"),
  });
  const markPaidMutation = trpc.partnerSettlement.markPaid.useMutation({
    onSuccess: (res: any) => {
      clearIdKey(`markPaid:${yearMonth}`);
      query.refetch?.();
      if (res?.failed && res.failed.length > 0) {
        toast.error(SETTLEMENT_REWARD_TEXT.paidFailedToast(res.failed.length));
      } else {
        toast.success(`${yearMonth} 정산금 지급 완료 처리되었습니다.`);
      }
    },
    onError: (err) => toast.error(err.message || "지급 처리 실패"),
  });

  const handleConfirmAll = async () => {
    const valid = partners.filter((p) => !p.confirmedAt);
    const confirmFn = typeof window !== "undefined" && typeof window.confirm === "function" ? window.confirm.bind(window) : () => true;
    if (valid.length > 0) {
      if (!confirmFn(`${yearMonth} 월 미확정 파트너 ${valid.length}명의 정산을 전체 확정하시겠습니까?`)) return;
      setConfirmProgress({ done: 0, total: valid.length });
    }
    try {
      if (valid.length > 0) {
        let done = 0;
        for (const p of valid) {
          const k = `confirm:${yearMonth}:${p.partnerId}`;
          await confirmMutation.mutateAsync({ yearMonth, partnerId: p.partnerId, idempotencyKey: getIdKey(k) });
          clearIdKey(k);
          setConfirmProgress({ done: ++done, total: valid.length });
        }
        toast.success(`${valid.length}명의 파트너 정산이 확정되었습니다.`);
      }
      if (status !== "confirmed" && status !== "paid") {
        const k = `confirm:${yearMonth}:all`;
        await confirmMutation.mutateAsync({ yearMonth, idempotencyKey: getIdKey(k) });
        clearIdKey(k);
        toast.success(CONFIRM_TEXT.settlementMonthConfirmed);
        await query.refetch?.();
      }
    } catch (err: any) {
      toast.error(err?.message || "일부 파트너 확정 중 오류가 발생했습니다.");
    } finally {
      setConfirmProgress(null);
    }
  };

  const handleExecutePending = () => {
    if (!pendingAction) return;
    if (pendingAction.kind === "close") closeMutation.mutate({ yearMonth, idempotencyKey: getIdKey(`close:${yearMonth}`) });
    else if (pendingAction.kind === "confirmOne") confirmMutation.mutate({ yearMonth, partnerId: pendingAction.partnerId, idempotencyKey: getIdKey(`confirm:${yearMonth}:${pendingAction.partnerId}`) });
    else if (pendingAction.kind === "markPaid") markPaidMutation.mutate({ yearMonth, idempotencyKey: getIdKey(`markPaid:${yearMonth}`) });
    setPendingAction(null);
  };

  const summary = calculateSettlementSummary(partners);
  const dialogProps = getSettlementDialogProps(pendingAction);

  if (query?.isLoading) {
    return (
      <div className={`rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-8 text-center text-[var(--admin-text-muted)] ${className}`}>
        정산 내역을 불러오는 중입니다...
      </div>
    );
  }

  return (
    <div className={`rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-5 text-xs text-[var(--admin-text-main)] space-y-4 ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--admin-card-border)] pb-3">
        <div className="flex items-center gap-2">
          <DollarSign className="h-5 w-5 text-[var(--admin-success-text)]" />
          <div>
            <h4 className="text-sm font-bold text-[var(--admin-text-main)]">{t("settlement.boardTitle")}</h4>
            <p className="text-[11px] text-[var(--admin-text-muted)]">{t("settlement.boardSubtitle")}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="month"
            value={yearMonth}
            onChange={(e) => setYearMonth(e.target.value)}
            className="rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-2.5 py-1 text-xs text-[var(--admin-text-main)] font-mono"
          />
          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${status === "paid" ? "bg-[var(--admin-success-soft)] text-[var(--admin-success-text)]" : status === "confirmed" ? "bg-[var(--admin-accent-glow)] text-[var(--admin-accent-text)]" : status === "closed" ? "bg-[var(--admin-warning-soft)] text-[var(--admin-warning-text)]" : "bg-[var(--admin-card)] text-[var(--admin-text-muted)]"}`}>
            {settlementStatusLabel(status)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {getSettlementSummaryCards(t, summary).map((item, i) => (
          <div key={i} className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-2.5">
            <span className="text-[11px] text-[var(--admin-text-muted)] block">{item.label}</span>
            <span className={`text-sm font-mono mt-0.5 block ${item.color}`}>{item.val}</span>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-3">
        <h5 className="text-[11px] font-semibold text-[var(--admin-text-muted)] mb-2">파트너별 개별 정산 내역</h5>
        {partners.length === 0 ? (
          <div className="py-6 text-center text-[var(--admin-text-muted)] text-xs">정산 대상 파트너가 없습니다.</div>
        ) : (
          <div className="space-y-1.5">
            {partners.map((p) => (
              <SettlementPartnerRow key={p.partnerId} row={p} monthStatus={status} role={role} yearMonth={yearMonth} onConfirm={(partnerId) => setPendingAction({ kind: "confirmOne", partnerId })} busy={confirmMutation.isPending || confirmProgress !== null} />
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-1.5 text-[var(--admin-text-muted)] text-[11px]">
          <ShieldCheck className="h-4 w-4 text-[var(--admin-accent-text)]" />
          <span>{CONFIRM_TEXT.settlementFlow}</span>
        </div>
        <div className="flex items-center gap-2">
          {status === "open" && (
            <button type="button" onClick={() => setPendingAction({ kind: "close" })} disabled={closeMutation.isPending} className="rounded-xl bg-[var(--admin-warning)] px-3 py-1.5 font-bold text-[var(--admin-on-accent)] hover:opacity-90">{t("settlement.closeMonthBtn")}</button>
          )}
          {canConfirmAll(status) && (
            <button type="button" onClick={handleConfirmAll} disabled={confirmMutation.isPending || confirmProgress !== null} className="rounded-xl bg-[var(--admin-accent)] px-3 py-1.5 font-bold text-[var(--admin-on-accent)] hover:opacity-90 disabled:opacity-40">
              {confirmProgress ? `확정 중 (${confirmProgress.done}/${confirmProgress.total})` : "전체 확정"}
            </button>
          )}
          {canMarkPaid(status) && (
            <button type="button" onClick={() => setPendingAction({ kind: "markPaid" })} disabled={markPaidMutation.isPending} className="rounded-xl bg-[var(--admin-success)] px-3 py-1.5 font-bold text-[var(--admin-on-accent)] hover:opacity-90">{SETTLEMENT_REWARD_TEXT.markAllPaid}</button>
          )}
          {status === "paid" && (
            <span className="flex items-center gap-1 text-[var(--admin-success-text)] font-bold"><CheckCircle2 className="h-4 w-4" /> {t("settlement.paidComplete")}</span>
          )}
        </div>
      </div>

      {dialogProps && (
        <ConfirmActionDialog
          open={Boolean(pendingAction)}
          onOpenChange={(open) => { if (!open) setPendingAction(null); }}
          title={dialogProps.title}
          description={dialogProps.description}
          confirmLabel={dialogProps.confirmLabel}
          cancelLabel={CONFIRM_TEXT.cancel}
          danger={dialogProps.danger}
          pending={closeMutation.isPending || confirmMutation.isPending || markPaidMutation.isPending}
          onConfirm={handleExecutePending}
        />
      )}
    </div>
  );
};
export default SettlementBoard;
