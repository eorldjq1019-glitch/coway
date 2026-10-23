import { Coins, AlertCircle } from "lucide-react";
import { PARTNER_PORTAL_TEXTS } from "./partnerPortalTexts";

export interface MonthlySettlementItem {
  month: string;
  contracts: number;
  grossAmount: number;
  withholdingTax: number;
  netAmount: number;
  status: "scheduled" | "paid" | "review";
  paidAt?: string | null;
  confirmedAt?: string | null;
  estimated?: boolean | number;
  isEstimate?: boolean;
  hqAmount?: number;
}

interface PartnerMonthlySettlementsProps {
  settlements: MonthlySettlementItem[];
}

export function PartnerMonthlySettlements({ settlements }: PartnerMonthlySettlementsProps) {
  const sorted = [...(settlements || [])].sort((a, b) => b.month.localeCompare(a.month));

  const getStatusBadge = (status: "scheduled" | "paid" | "review") => {
    switch (status) {
      case "paid":
        return (
          <span className="px-2 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            {PARTNER_PORTAL_TEXTS.statusPaid}
          </span>
        );
      case "scheduled":
        return (
          <span className="px-2 py-0.5 rounded text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            {PARTNER_PORTAL_TEXTS.statusScheduled}
          </span>
        );
      case "review":
      default:
        return (
          <span className="px-2 py-0.5 rounded text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            {PARTNER_PORTAL_TEXTS.statusReview}
          </span>
        );
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-slate-800 text-base flex items-center gap-2">
          <Coins className="w-4 h-4 text-emerald-700" />
          {PARTNER_PORTAL_TEXTS.monthlySettlementsTitle}
        </h3>
      </div>

      {sorted.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-400">
          {PARTNER_PORTAL_TEXTS.noSettlements}
        </div>
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 font-medium">
                  <th className="py-2.5 px-3">{PARTNER_PORTAL_TEXTS.monthCol}</th>
                  <th className="py-2.5 px-3 text-right">{PARTNER_PORTAL_TEXTS.contractsCol}</th>
                  <th className="py-2.5 px-3 text-right">{PARTNER_PORTAL_TEXTS.grossAmountCol}</th>
                  <th className="py-2.5 px-3 text-right">{PARTNER_PORTAL_TEXTS.withholdingTaxCol}</th>
                  <th className="py-2.5 px-3 text-right">{PARTNER_PORTAL_TEXTS.netAmountCol}</th>
                  <th className="py-2.5 px-3 text-center">{PARTNER_PORTAL_TEXTS.statusCol}</th>
                  <th className="py-2.5 px-3 text-right">{PARTNER_PORTAL_TEXTS.paidAtCol}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sorted.map((item) => {
                  const isEst = item.estimated || item.isEstimate;
                  return (
                    <tr key={item.month} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-3 font-semibold text-slate-800">
                        {item.month}
                        {isEst && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            {PARTNER_PORTAL_TEXTS.estimateBadge}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right text-slate-600 font-medium">{item.contracts}건</td>
                      <td className="py-3 px-3 text-right text-slate-600">{(item.grossAmount || 0).toLocaleString()}원</td>
                      <td className="py-3 px-3 text-right text-slate-400">{(item.withholdingTax || 0).toLocaleString()}원</td>
                      <td className="py-3 px-3 text-right font-bold text-emerald-700">{(item.netAmount || 0).toLocaleString()}원</td>
                      <td className="py-3 px-3 text-center">{getStatusBadge(item.status)}</td>
                      <td className="py-3 px-3 text-right text-slate-400 font-mono">{item.paidAt || "-"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List View (< md) */}
          <div className="md:hidden space-y-3">
            {sorted.map((item) => {
              const isEst = item.estimated || item.isEstimate;
              return (
                <div key={item.month} className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-slate-800 text-sm">{item.month}</span>
                      {isEst && (
                        <span className="px-1.5 py-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          {PARTNER_PORTAL_TEXTS.estimateBadge}
                        </span>
                      )}
                    </div>
                    {getStatusBadge(item.status)}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-slate-500 pt-1">
                    <div>{PARTNER_PORTAL_TEXTS.contractsCol}: <span className="text-slate-700 font-semibold">{item.contracts}건</span></div>
                    <div className="text-right">{PARTNER_PORTAL_TEXTS.grossAmountCol}: <span className="text-slate-700">{(item.grossAmount || 0).toLocaleString()}원</span></div>
                    <div>{PARTNER_PORTAL_TEXTS.withholdingTaxCol}: <span className="text-slate-400">{(item.withholdingTax || 0).toLocaleString()}원</span></div>
                    <div className="text-right">{PARTNER_PORTAL_TEXTS.paidAtCol}: <span className="text-slate-500 font-mono">{item.paidAt || "-"}</span></div>
                  </div>
                  <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between">
                    <span className="font-semibold text-slate-600">{PARTNER_PORTAL_TEXTS.netAmountCol}</span>
                    <span className="font-bold text-emerald-700 text-sm">{(item.netAmount || 0).toLocaleString()}원</span>
                  </div>
                </div>
              );
            })}
          </div>

          {sorted.some((i) => i.estimated || i.isEstimate) && (
            <p className="text-[11px] text-amber-600 flex items-center gap-1 pt-1">
              <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
              {PARTNER_PORTAL_TEXTS.estimateNotice}
            </p>
          )}
        </>
      )}
    </div>
  );
}
