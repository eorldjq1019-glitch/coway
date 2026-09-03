import React, { useState } from "react";
import { useI18n } from "@/lib/i18n/useI18n";
import { ShieldAlert, AlertTriangle, CheckCircle, Clock } from "lucide-react";
import { toast } from "sonner";

export interface SecurityAlertItem {
  id: string;
  type: string;
  severity: "critical" | "high" | "medium" | "low";
  message: string;
  createdAt: string;
}

export interface SecurityAlertsProps {
  className?: string;
}

export const SecurityAlerts: React.FC<SecurityAlertsProps> = ({ className = "" }) => {
  const { t } = useI18n();
  const [alerts, setAlerts] = useState<SecurityAlertItem[]>([
    {
      id: "sec-01",
      type: "unmask_surge",
      severity: "critical",
      message: "최근 10분간 고객 연락처 마스킹 해제 12건 감지 (임계치 초과)",
      createdAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
    },
    {
      id: "sec-02",
      type: "night_access",
      severity: "medium",
      message: "심야 시간대(23:14) 지점 관리자 접근 감지",
      createdAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
    },
  ]);

  const handleResolve = (id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
    toast.success(t("security.alertResolved"));
  };

  return (
    <div className={`rounded-2xl border border-slate-800 bg-slate-900/60 p-5 text-xs text-slate-200 backdrop-blur-sm space-y-4 ${className}`}>
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-rose-400" />
          <div>
            <h4 className="text-sm font-bold text-white">{t("security.title")}</h4>
            <p className="text-[11px] text-slate-400">{t("security.subtitle")}</p>
          </div>
        </div>
        <span className="rounded-full bg-rose-500/20 px-2.5 py-0.5 text-[11px] font-bold text-rose-300 ring-1 ring-rose-500/30">
          {alerts.length} {t("security.activeCount")}
        </span>
      </div>

      <div className="space-y-2.5">
        {alerts.length === 0 ? (
          <div className="py-6 text-center text-slate-500">
            <CheckCircle className="mx-auto h-6 w-6 text-emerald-400 mb-1" />
            <p>{t("security.noAlerts")}</p>
          </div>
        ) : (
          alerts.map((item) => {
            const isCrit = item.severity === "critical" || item.severity === "high";
            const badgeClass = isCrit
              ? "bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40"
              : "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40";

            return (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-3"
              >
                <div className="flex items-center gap-2.5">
                  <span className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${badgeClass}`}>
                    {item.severity.toUpperCase()}
                  </span>
                  <div>
                    <div className="font-semibold text-slate-200">{item.message}</div>
                    <div className="flex items-center gap-1 text-[10px] text-slate-400 mt-0.5">
                      <Clock className="h-2.5 w-2.5" />
                      <span>{new Date(item.createdAt).toLocaleTimeString("ko-KR")}</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleResolve(item.id)}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-slate-700 hover:text-white"
                >
                  {t("security.resolveBtn")}
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
export default SecurityAlerts;
