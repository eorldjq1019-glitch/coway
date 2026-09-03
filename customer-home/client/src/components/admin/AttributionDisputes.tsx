import React, { useState } from "react";
import { AlertTriangle, CheckCircle, Clock, ShieldCheck, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";

export interface AttributionDisputeItem {
  id: string;
  phone: string;
  firstCode: string;
  lastCode: string;
  rule: "first" | "last";
  status: "open" | "resolved";
  resolvedCode?: string;
  createdAt: string;
}

export interface AttributionDisputesProps {
  className?: string;
}

export const AttributionDisputes: React.FC<AttributionDisputesProps> = ({ className = "" }) => {
  const { t } = useI18n();
  const [disputes, setDisputes] = useState<AttributionDisputeItem[]>([
    {
      id: "disp-01",
      phone: "010-****-7712",
      firstCode: "CW_KIM_01",
      lastCode: "CW_LEE_09",
      rule: "first",
      status: "open",
      createdAt: new Date(Date.now() - 3600 * 1000 * 4).toISOString(),
    },
  ]);

  const resolveMutation = trpc.partnerSettlement.resolveDispute.useMutation({
    onSuccess: (_, vars) => {
      setDisputes((prev) =>
        prev.map((d) => (d.id === vars.disputeId ? { ...d, status: "resolved", resolvedCode: vars.resolvedCode } : d))
      );
      toast.success(`${vars.resolvedCode} 코드로 기여 귀속이 최종 확정되었습니다.`);
    },
    onError: (err) => toast.error(err.message || "분쟁 판정 처리 실패"),
  });

  const handleResolve = (disputeId: string, chosenCode: string) => {
    resolveMutation.mutate({ disputeId, resolvedCode: chosenCode });
  };

  return (
    <div className={`rounded-2xl border border-slate-800 bg-slate-900/60 p-5 text-xs text-slate-200 backdrop-blur-sm space-y-4 ${className}`}>
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-amber-400" />
          <div>
            <h4 className="text-sm font-bold text-white">{t("dispute.title")}</h4>
            <p className="text-[11px] text-slate-400">{t("dispute.subtitle")}</p>
          </div>
        </div>
        <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-300 ring-1 ring-amber-500/30">
          {disputes.filter((d) => d.status === "open").length} {t("dispute.activeCount")}
        </span>
      </div>

      <div className="space-y-2.5">
        {disputes.length === 0 ? (
          <div className="py-6 text-center text-slate-500">
            <CheckCircle className="mx-auto h-6 w-6 text-emerald-400 mb-1" />
            <p>{t("dispute.noDisputes")}</p>
          </div>
        ) : (
          disputes.map((item) => (
            <div
              key={item.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-white font-bold">{item.phone}</span>
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-400">
                    기본 정책: {item.rule === "first" ? "최초 유입(First Touch)" : "최종 유입(Last Touch)"}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 flex items-center gap-3">
                  <span>최초 추천인: <strong className="text-cyan-300">{item.firstCode}</strong></span>
                  <span>최종 추천인: <strong className="text-amber-300">{item.lastCode}</strong></span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {item.status === "open" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleResolve(item.id, item.firstCode)}
                      disabled={resolveMutation.isPending}
                      className="rounded-lg bg-cyan-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-cyan-600 disabled:opacity-50"
                    >
                      최초 코드({item.firstCode}) 귀속
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolve(item.id, item.lastCode)}
                      disabled={resolveMutation.isPending}
                      className="rounded-lg bg-amber-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-600 disabled:opacity-50"
                    >
                      최종 코드({item.lastCode}) 귀속
                    </button>
                  </>
                ) : (
                  <span className="flex items-center gap-1 text-emerald-400 font-bold text-[11px]">
                    <UserCheck className="h-4 w-4" />
                    {item.resolvedCode} 귀속 확정됨
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
export default AttributionDisputes;
