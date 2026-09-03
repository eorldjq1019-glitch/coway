import React, { useState } from "react";
import { ShieldAlert, AlertTriangle, CheckCircle, Shield, UserX } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";

export interface ComplianceFlagItem {
  id: string;
  targetCode: string;
  ipHash: string;
  reason: string;
  occurrences: number;
  status: "flagged" | "held" | "cleared";
  createdAt: string;
}

export interface ComplianceFlagsProps {
  className?: string;
}

export const ComplianceFlags: React.FC<ComplianceFlagsProps> = ({ className = "" }) => {
  const { t } = useI18n();
  const [flags, setFlags] = useState<ComplianceFlagItem[]>([
    {
      id: "flag-1",
      targetCode: "CW_ABUSE_99",
      ipHash: "a8f3b2c1d4e5f607",
      reason: "동일 IP에서 24시간 내 7회 중복 신청 인입 감지",
      occurrences: 7,
      status: "held",
      createdAt: new Date().toLocaleDateString("ko-KR"),
    },
  ]);

  const resolveMutation = trpc.partnerReview.resolveFlag.useMutation({
    onSuccess: (_, vars) => {
      setFlags((prev) =>
        prev.map((f) => (f.id === vars.flagId ? { ...f, status: vars.status } : f))
      );
      toast.success(`이상 징후 플래그 상태가 [${vars.status}] 처리되었습니다.`);
    },
    onError: (err) => toast.error(err.message || "플래그 상태 변경 실패"),
  });

  const handleAction = (flagId: string, status: "held" | "cleared") => {
    resolveMutation.mutate({ flagId, status });
  };

  return (
    <div className={`rounded-2xl border border-slate-800 bg-slate-900/60 p-5 text-xs text-slate-200 backdrop-blur-sm space-y-4 ${className}`}>
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-rose-400" />
          <div>
            <h4 className="text-sm font-bold text-white">{t("compliance.title")}</h4>
            <p className="text-[11px] text-slate-400">{t("compliance.subtitle")}</p>
          </div>
        </div>
        <span className="rounded-full bg-rose-500/20 px-2.5 py-0.5 text-[11px] font-bold text-rose-300 ring-1 ring-rose-500/30">
          {flags.filter((f) => f.status === "held").length}건 보류 중
        </span>
      </div>

      <div className="space-y-2.5">
        {flags.length === 0 ? (
          <p className="py-6 text-center text-slate-500">현재 감지된 이상 징후가 없습니다.</p>
        ) : (
          flags.map((item) => (
            <div
              key={item.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between rounded-xl border border-slate-800 bg-slate-950 p-3.5 gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-cyan-300 font-bold">{item.targetCode}</span>
                  <span className="font-mono text-[10px] text-slate-500">IP: {item.ipHash}</span>
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    item.status === "held" ? "bg-rose-500/20 text-rose-400" :
                    item.status === "cleared" ? "bg-emerald-500/20 text-emerald-300" :
                    "bg-amber-500/20 text-amber-300"
                  }`}>
                    {item.status.toUpperCase()}
                  </span>
                </div>
                <div className="text-slate-400 text-[11px]">{item.reason}</div>
              </div>

              <div className="flex items-center gap-2">
                {item.status === "held" && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleAction(item.id, "cleared")}
                      className="rounded-lg bg-slate-800 px-2.5 py-1 text-slate-300 hover:text-white"
                    >
                      정상 해제
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAction(item.id, "held")}
                      className="rounded-lg bg-rose-950/70 border border-rose-800/60 px-2.5 py-1 text-rose-300 font-bold"
                    >
                      보류 유지
                    </button>
                  </>
                )}
                {item.status === "cleared" && (
                  <span className="flex items-center gap-1 text-emerald-400 font-semibold">
                    <CheckCircle className="h-4 w-4" /> 해제 완료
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
export default ComplianceFlags;
