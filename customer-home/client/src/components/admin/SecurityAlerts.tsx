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

  return (
    <div className={`rounded-2xl border border-slate-800 bg-slate-900/60 p-5 text-xs text-slate-200 backdrop-blur-sm space-y-4 ${className}`}>
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-amber-400" />
          <div>
            <h4 className="text-sm font-bold text-white">{t("security.title")}</h4>
            <p className="text-[11px] text-slate-400">{t("security.subtitle")}</p>
          </div>
        </div>
        <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-300 ring-1 ring-amber-500/30">
          준비 중
        </span>
      </div>

      <div className="py-6 text-center text-slate-400 space-y-1">
        <Clock className="mx-auto h-6 w-6 text-amber-400 mb-1" />
        <p className="font-semibold text-slate-300">보안 이상징후 실시간 감지 연동 준비 중</p>
        <p className="text-[11px] text-slate-500">마스킹 해제 급증 및 심야 접근 실데이터 수집 연동 후 활성화됩니다.</p>
      </div>
    </div>
  );
};

export default SecurityAlerts;
