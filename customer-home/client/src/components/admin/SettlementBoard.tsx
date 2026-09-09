import React, { useState } from "react";
import { DollarSign, CheckCircle2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { currentYearMonthKst, settlementStatusLabel, canConfirmAll, canMarkPaid, type SettlementStatus } from "../../../../shared/settlementStatus";

export interface PartnerSettlementRow {
  partnerId: string; name: string; code: string; contracts: number;
  gross: number; net: number; unmapped?: boolean;
  confirmedAt?: string | Date | null;
}

export interface SettlementBoardProps {
  className?: string;
  initialYearMonth?: string;
}

export const SettlementBoard: React.FC<SettlementBoardProps> = ({ className = "", initialYearMonth }) => {
  const { t } = useI18n();
  const [yearMonth, setYearMonth] = useState(initialYearMonth ?? currentYearMonthKst());
  const [confirmProgress, setConfirmProgress] = useState<{ done: number; total: number } | null>(null);

  const query = trpc.partnerSettlement.listForMonth.useQuery({ yearMonth });
  const rawData = Array.isArray(query.data) ? query.data : (query.data?.items ?? []);
  const status: SettlementStatus = (!Array.isArray(query.data) && query.data?.status) ? query.data.status : "closed";

  const partners: PartnerSettlementRow[] = rawData.map((p: any) => ({
    partnerId: p.partnerId || p.id || "", name: p.name || "파트너", code: p.cowaySellerCode || p.code || "CW0000",
    contracts: p.contracts ?? 0, gross: p.gross ?? p.grossAmount ?? p.estimated ?? 0, net: p.net ?? p.netAmount ?? p.hqAmount ?? 0,
    unmapped: p.unmapped ?? false, confirmedAt: p.confirmedAt ?? null,
  }));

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
    const valid = partners.filter((p) => !p.unmapped && !p.confirmedAt);
    if (valid.length === 0) {
      toast.info("확정할 대상 파트너가 없습니다.");
      return;
    }
    const confirmFn = typeof window !== "undefined" && typeof window.confirm === "function" ? window.confirm.bind(window) : () => true;
    if (!confirmFn(`${yearMonth} 월 미확정 파트너 ${valid.length}명의 정산을 전체 확정하시겠습니까?`)) {
      return;
    }
    setConfirmProgress({ done: 0, total: valid.length });
    try {
      let done = 0;
      for (const p of valid) {
        await confirmMutation.mutateAsync({ yearMonth, partnerId: p.partnerId });
        done++;
        setConfirmProgress({ done, total: valid.length });
      }
      toast.success(`${valid.length}명의 파트너 정산이 확정되었습니다.`);
      await query.refetch?.();
    } catch (err: any) {
      toast.error(err?.message || "일부 파트너 확정 중 오류가 발생했습니다.");
    } finally {
      setConfirmProgress(null);
    }
  };

  const summary = {
    partners: partners.length,
    contracts: partners.reduce((s, p) => s + p.contracts, 0),
    gross: partners.reduce((s, p) => s + p.gross, 0),
    tax: Math.floor(partners.reduce((s, p) => s + p.gross, 0) * 0.033),
    net: partners.reduce((s, p) => s + p.net, 0),
  };

  if (query?.isLoading) {
    return (
      <div className={`rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-center text-slate-400 ${className}`}>
        정산 내역을 불러오는 중입니다...
      </div>
    );
  }

  return (
    <div className={`rounded-2xl border border-slate-800 bg-slate-900/70 p-5 text-xs text-slate-200 backdrop-blur-sm space-y-4 ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <DollarSign className="h-5 w-5 text-emerald-400" />
          <div>
            <h4 className="text-sm font-bold text-white">{t("settlement.boardTitle")}</h4>
            <p className="text-[11px] text-slate-400">{t("settlement.boardSubtitle")}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="month"
            value={yearMonth}
            onChange={(e) => setYearMonth(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-200 font-mono"
          />
          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
            status === "paid" ? "bg-emerald-500/20 text-emerald-300" :
            status === "confirmed" ? "bg-cyan-500/20 text-cyan-300" :
            status === "closed" ? "bg-amber-500/20 text-amber-300" : "bg-slate-700/60 text-slate-300"
          }`}>
            {settlementStatusLabel(status)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {[
          { label: t("settlement.totalContracts"), val: `${summary.contracts}건 (${summary.partners}명)`, color: "text-white" },
          { label: t("settlement.grossAmount"), val: `${summary.gross.toLocaleString()}원`, color: "text-white" },
          { label: `${t("settlement.withholdingTax")} (3.3%)`, val: `-${summary.tax.toLocaleString()}원`, color: "text-rose-400" },
          { label: t("settlement.netAmount"), val: `${summary.net.toLocaleString()}원`, color: "text-emerald-400 font-bold" },
        ].map((item, i) => (
          <div key={i} className="rounded-xl border border-slate-800/80 bg-slate-950/50 p-2.5">
            <span className="text-[11px] text-slate-400 block">{item.label}</span>
            <span className={`text-sm font-mono mt-0.5 block ${item.color}`}>{item.val}</span>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-slate-800/80 bg-slate-950/40 p-3">
        <h5 className="text-[11px] font-semibold text-slate-300 mb-2">파트너별 개별 정산 내역</h5>
        {partners.length === 0 ? (
          <div className="py-6 text-center text-slate-400 text-xs">정산 대상 파트너가 없습니다.</div>
        ) : (
          <div className="space-y-1.5">
          {partners.map((p) => {
            const isConfirmed = Boolean(p.confirmedAt) || status === "confirmed" || status === "paid";
            return (
              <div key={p.partnerId} className="flex items-center justify-between p-2 rounded bg-slate-900/60 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-white">{p.name}</span>
                  <span className="text-[11px] font-mono text-slate-400">({p.code})</span>
                  {p.unmapped && <span className="text-[11px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold">미매핑</span>}
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-slate-300">{p.contracts}건</span>
                  <span className="font-mono text-emerald-400 font-bold">{p.net.toLocaleString()}원</span>
                  <button
                    type="button"
                    onClick={() => confirmMutation.mutate({ yearMonth, partnerId: p.partnerId })}
                    disabled={p.unmapped || isConfirmed || confirmMutation.isPending || confirmProgress !== null}
                    className="rounded-lg bg-cyan-600/80 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-cyan-500 disabled:opacity-40"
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
        <div className="flex items-center gap-1.5 text-slate-400 text-[11px]">
          <ShieldCheck className="h-4 w-4 text-cyan-400" />
          <span>마감(팀장) → 확정(지점장) → 지급완료(대표) 승인 절차가 적용됩니다.</span>
        </div>
        <div className="flex items-center gap-2">
          {status === "open" && (
            <button type="button" onClick={() => closeMutation.mutate({ yearMonth })} disabled={closeMutation.isPending} className="rounded-xl bg-amber-600 px-3 py-1.5 font-bold text-white hover:bg-amber-500">{t("settlement.closeMonthBtn")}</button>
          )}
          {canConfirmAll(status) && (
            <button type="button" onClick={handleConfirmAll} disabled={confirmMutation.isPending || confirmProgress !== null} className="rounded-xl bg-cyan-600 px-3 py-1.5 font-bold text-white hover:bg-cyan-500 disabled:opacity-40">
              {confirmProgress ? `확정 중 (${confirmProgress.done}/${confirmProgress.total})` : "전체 확정"}
            </button>
          )}
          {canMarkPaid(status) && (
            <button type="button" onClick={() => markPaidMutation.mutate({ yearMonth })} disabled={markPaidMutation.isPending} className="rounded-xl bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-500">{t("settlement.markPaidBtn")}</button>
          )}
          {status === "paid" && (
            <span className="flex items-center gap-1 text-emerald-400 font-bold"><CheckCircle2 className="h-4 w-4" /> {t("settlement.paidComplete")}</span>
          )}
        </div>
      </div>
    </div>
  );
};
export default SettlementBoard;

