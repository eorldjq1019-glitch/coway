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
    <div className={`rounded-2xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_60%,transparent)] p-5 text-xs text-[var(--admin-text-main)] backdrop-blur-sm space-y-4 ${className}`}>
      <div className="flex items-center justify-between border-b border-[var(--admin-card-border)] pb-3">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-[var(--admin-warning-text)]" />
          <div>
            <h4 className="text-sm font-bold text-[var(--admin-text-main)]">{t("security.title")}</h4>
            <p className="text-[11px] text-[var(--admin-text-muted)]">{t("security.subtitle")}</p>
          </div>
        </div>
        <span className="rounded-full bg-[var(--admin-warning-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--admin-warning-text)] ring-1 ring-[var(--admin-warning-border)]">
          준비 중
        </span>
      </div>

      <div className="py-6 text-center text-[var(--admin-text-muted)] space-y-1">
        <Clock className="mx-auto h-6 w-6 text-[var(--admin-warning-text)] mb-1" />
        <p className="font-semibold text-[var(--admin-text-main)]">보안 이상징후 실시간 감지 연동 준비 중</p>
        <p className="text-[11px] text-[var(--admin-text-muted)]">마스킹 해제 급증 및 심야 접근 실데이터 수집 연동 후 활성화됩니다.</p>
      </div>
    </div>
  );
};

export default SecurityAlerts;
