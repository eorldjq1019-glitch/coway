import React, { useState } from "react";
import { DollarSign, CheckCircle2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { currentYearMonthKst, settlementStatusLabel, canConfirmAll, canMarkPaid, type SettlementStatus } from "../../../../shared/settlementStatus";
import { ConfirmActionDialog } from "./ConfirmActionDialog"; import { PARTNER_OPS_TEXT } from "@/lib/partnerOpsText";
import { CONFIRM_TEXT, calculateSettlementSummary, getSettlementDialogProps, getSettlementSummaryCards, normalizePartners, type PartnerSettlementRow, type PendingSettlementAction } from "@/lib/confirmTexts";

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

  const query = trpc.partnerSettlement.listForMonth.useQuery({ yearMonth });
  const rawData = Array.isArray(query.data) ? query.data : (query.data?.items ?? []);
  const status: SettlementStatus = (!Array.isArray(query.data) && query.data?.status) ? query.data.status : "closed";
  const partners = normalizePartners(rawData);

  const closeMutation = trpc.partnerSettlement.close.useMutation({
    onSuccess: () => { query.refetch?.(); toast.success(`${yearMonth} 정산이 마감(집계)되었습니다.`); },
    onError: (err) => toast.error(err.message || "마감 실패"),
  });
  const confirmMutation = trpc.partnerSettlement.confirm.useMutation({
    onSuccess: () => { query.refetch?.(); toast.success(`${yearMonth} 정산이 확정되었습니다.`); },
    onError: (err) => toast.error(err.message || "확정 실패"),
  });
  const markPaidMutation = trpc.partnerSettlement.markPaid.useMutation({
    onSuccess: () => { query.refetch?.(); toast.success(`${yearMonth} 정산금 지급 완료 처리되었습니다.`); },
    onError: (err) => toast.error(err.message || "지급 처리 실패"),
  });

  const handleConfirmAll = async () => {
    const unmapped = partners.filter((p) => p.unmapped);
    if (unmapped.length > 0) return void toast.error(CONFIRM_TEXT.unmappedLeft(unmapped.length));
    const valid = partners.filter((p) => !p.unmapped && !p.confirmedAt);
    const confirmFn = typeof window !== "undefined" && typeof window.confirm === "function" ? window.confirm.bind(window) : () => true;
    if (valid.length > 0) {
      if (!confirmFn(`${yearMonth} 월 미확정 파트너 ${valid.length}명의 정산을 전체 확정하시겠습니까?`)) return;
      setConfirmProgress({ done: 0, total: valid.length });
    }
    try {
      if (valid.length > 0) {
        let done = 0;
        for (const p of valid) {
          await confirmMutation.mutateAsync({ yearMonth, partnerId: p.partnerId });
          setConfirmProgress({ done: ++done, total: valid.length });
        }
        toast.success(`${valid.length}명의 파트너 정산이 확정되었습니다.`);
      }
      if (status !== "confirmed" && status !== "paid") {
        await confirmMutation.mutateAsync({ yearMonth });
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
    if (pendingAction.kind === "close") closeMutation.mutate({ yearMonth });
    else if (pendingAction.kind === "confirmOne") confirmMutation.mutate({ yearMonth, partnerId: pendingAction.partnerId });
    else if (pendingAction.kind === "markPaid") markPaidMutation.mutate({ yearMonth });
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
          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
            status === "paid" ? "bg-[var(--admin-success-soft)] text-[var(--admin-success-text)]" :
            status === "confirmed" ? "bg-[var(--admin-accent-glow)] text-[var(--admin-accent-text)]" :
            status === "closed" ? "bg-[var(--admin-warning-soft)] text-[var(--admin-warning-text)]" : "bg-[var(--admin-card)] text-[var(--admin-text-muted)]"
          }`}>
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
          {partners.map((p) => {
            const isConfirmed = Boolean(p.confirmedAt) || status === "confirmed" || status === "paid";
            return (
              <div key={p.partnerId} className="flex items-center justify-between p-2 rounded bg-[var(--admin-card)] text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[var(--admin-text-main)]">{p.name}</span>
                  <span className="text-[11px] font-mono text-[var(--admin-text-muted)]">({p.code})</span>
                  {p.unmapped && <span className="text-[11px] px-1.5 py-0.5 rounded bg-[var(--admin-danger-soft)] text-[var(--admin-danger-text)] font-bold">미매핑</span>}
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[var(--admin-text-muted)]">{p.contracts}건</span>
                  <span className="font-mono text-[var(--admin-success-text)] font-bold">{!p.confirmedAt && !p.net ? PARTNER_OPS_TEXT.beforeConfirm : `${p.net.toLocaleString()}원`}</span>
                  <button
                    type="button"
                    onClick={() => setPendingAction({ kind: "confirmOne", partnerId: p.partnerId })}
                    disabled={p.unmapped || isConfirmed || confirmMutation.isPending || confirmProgress !== null}
                    className="rounded-lg bg-[var(--admin-accent)] px-2.5 py-1 text-[11px] font-bold text-[var(--admin-on-accent)] hover:opacity-90 disabled:opacity-40"
                  >
                    {isConfirmed ? "확정됨" : "확정"}
                  </button>
                </div>
              </div>
            );
          })}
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
            <button type="button" onClick={() => setPendingAction({ kind: "markPaid" })} disabled={markPaidMutation.isPending} className="rounded-xl bg-[var(--admin-success)] px-3 py-1.5 font-bold text-[var(--admin-on-accent)] hover:opacity-90">{t("settlement.markPaidBtn")}</button>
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
