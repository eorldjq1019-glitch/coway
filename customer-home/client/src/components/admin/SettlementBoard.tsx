import React, { useState } from "react";
import { DollarSign, CheckCircle2, Lock, ArrowRight, ShieldCheck, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";

export interface SettlementBoardProps {
  className?: string;
}

export const SettlementBoard: React.FC<SettlementBoardProps> = ({ className = "" }) => {
  const { t } = useI18n();
  const [yearMonth, setYearMonth] = useState("2026-08");
  const [status, setStatus] = useState<"open" | "closed" | "confirmed" | "paid">("closed");

  const closeMutation = trpc.partnerSettlement.close.useMutation({
    onSuccess: () => {
      setStatus("closed");
      toast.success(`${yearMonth} 정산이 마감(집계)되었습니다.`);
    },
    onError: (err) => toast.error(err.message || "마감 실패"),
  });

  const confirmMutation = trpc.partnerSettlement.confirm.useMutation({
    onSuccess: () => {
      setStatus("confirmed");
      toast.success(`${yearMonth} 정산이 확정되었습니다.`);
    },
    onError: (err) => toast.error(err.message || "확정 실패"),
  });

  const markPaidMutation = trpc.partnerSettlement.markPaid.useMutation({
    onSuccess: () => {
      setStatus("paid");
      toast.success(`${yearMonth} 정산금 지급 완료 처리되었습니다.`);
    },
    onError: (err) => toast.error(err.message || "지급 처리 실패"),
  });

  const summary = {
    partners: 12,
    contracts: 24,
    gross: 2880000,
    tax: 95040,
    net: 2784960,
  };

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
            status === "closed" ? "bg-amber-500/20 text-amber-300" :
            "bg-slate-700/60 text-slate-300"
          }`}>
            {status.toUpperCase()}
          </span>
        </div>
      </div>

      {/* 정산 요약 수치 */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
          <span className="text-slate-400 text-[11px]">{t("settlement.totalContracts")}</span>
          <div className="text-base font-bold text-white mt-0.5">{summary.contracts}건 ({summary.partners}명)</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
          <span className="text-slate-400 text-[11px]">{t("settlement.grossAmount")}</span>
          <div className="text-base font-bold text-white mt-0.5">{summary.gross.toLocaleString()}원</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
          <span className="text-slate-400 text-[11px]">{t("settlement.withholdingTax")} (3.3%)</span>
          <div className="text-base font-bold text-rose-400 mt-0.5">-{summary.tax.toLocaleString()}원</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
          <span className="text-slate-400 text-[11px]">{t("settlement.netAmount")}</span>
          <div className="text-base font-bold text-emerald-400 mt-0.5">{summary.net.toLocaleString()}원</div>
        </div>
      </div>

      {/* 워크플로 3단계 액션 */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-1.5 text-slate-400 text-[11px]">
          <ShieldCheck className="h-4 w-4 text-cyan-400" />
          <span>마감(팀장) → 확정(지점장) → 지급완료(대표) 승인 절차가 적용됩니다.</span>
        </div>

        <div className="flex items-center gap-2">
          {status === "open" && (
            <button
              type="button"
              onClick={() => closeMutation.mutate({ yearMonth })}
              disabled={closeMutation.isPending}
              className="rounded-xl bg-amber-600 px-3 py-1.5 font-bold text-white hover:bg-amber-500"
            >
              {t("settlement.closeMonthBtn")}
            </button>
          )}
          {status === "closed" && (
            <button
              type="button"
              onClick={() => confirmMutation.mutate({ yearMonth })}
              disabled={confirmMutation.isPending}
              className="rounded-xl bg-cyan-600 px-3 py-1.5 font-bold text-white hover:bg-cyan-500"
            >
              {t("settlement.confirmBtn")}
            </button>
          )}
          {status === "confirmed" && (
            <button
              type="button"
              onClick={() => markPaidMutation.mutate({ yearMonth })}
              disabled={markPaidMutation.isPending}
              className="rounded-xl bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-500"
            >
              {t("settlement.markPaidBtn")}
            </button>
          )}
          {status === "paid" && (
            <span className="flex items-center gap-1 text-emerald-400 font-bold">
              <CheckCircle2 className="h-4 w-4" /> {t("settlement.paidComplete")}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
export default SettlementBoard;
