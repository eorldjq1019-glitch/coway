import React, { useState } from "react";
import { ShieldAlert, AlertTriangle, CheckCircle, Shield, UserX } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";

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

const COMPLIANCE_STATUS_LABELS: Record<ComplianceFlagItem["status"], string> = {
  flagged: "확인 필요",
  held: "보류 중",
  cleared: "해제됨",
};

export const ComplianceFlags: React.FC<ComplianceFlagsProps> = ({ className = "" }) => {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const flagsQuery = trpc.partnerReview.complianceFlags.useQuery();
  const flags = (flagsQuery.data || []) as unknown as ComplianceFlagItem[];

  const resolveMutation = trpc.partnerReview.resolveFlag.useMutation({
    onSuccess: (_, vars) => {
      utils.partnerReview.complianceFlags.invalidate();
      const statusLabel = COMPLIANCE_STATUS_LABELS[vars.status] ?? vars.status;
      toast.success(`이상 징후 플래그 상태가 [${statusLabel}] 처리되었습니다.`);
    },
    onError: (err) => toast.error(err.message || "플래그 상태 변경 실패"),
  });

  const handleAction = (flagId: string, status: "held" | "cleared") => {
    resolveMutation.mutate({ flagId, status });
  };

  return (
    <div className={`rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-5 text-xs text-[var(--admin-text-main)] space-y-4 ${className}`}>
      <div className="flex items-center justify-between gap-3 border-b border-[var(--admin-card-border)] pb-3">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-[var(--admin-danger-text)]" />
          <div>
            <h4 className="text-sm font-bold text-[var(--admin-text-main)]">{t("compliance.title")}</h4>
            <p className="text-[11px] text-[var(--admin-text-muted)]">{t("compliance.subtitle")}</p>
          </div>
        </div>
        <span className="rounded-full bg-[var(--admin-danger-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--admin-danger-text)] ring-1 ring-[var(--admin-danger-border)] whitespace-nowrap shrink-0">
          {flags.filter((f) => f.status === "held").length}건 보류 중
        </span>
      </div>

      <div className="space-y-2.5">
        {flagsQuery.isError ? (
          <p className="py-6 text-center text-[var(--admin-danger-text)]">{ADMIN_STATE_TEXT.loadFailDesc}</p>
        ) : flags.length === 0 ? (
          <p className="py-6 text-center text-[var(--admin-text-muted)]">현재 감지된 이상 징후가 없습니다.</p>
        ) : (
          flags.map((item) => (
            <div
              key={item.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-bg)] p-3.5 gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[var(--admin-accent-text)] font-bold">{item.targetCode}</span>
                  <span className="font-mono text-[10px] text-[var(--admin-text-muted)]">IP: {item.ipHash}</span>
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    item.status === "held" ? "bg-[var(--admin-danger-soft)] text-[var(--admin-danger-text)]" :
                    item.status === "cleared" ? "bg-[var(--admin-success-soft)] text-[var(--admin-success-text)]" :
                    "bg-[var(--admin-warning-soft)] text-[var(--admin-warning-text)]"
                  }`}>
                    {COMPLIANCE_STATUS_LABELS[item.status] ?? item.status.toUpperCase()}
                  </span>
                </div>
                <div className="text-[var(--admin-text-muted)] text-[11px]">{item.reason}</div>
              </div>

              <div className="flex items-center gap-2">
                {item.status === "held" && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleAction(item.id, "cleared")}
                      className="rounded-lg bg-[var(--admin-card)] px-2.5 py-1 text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"
                    >
                      정상 해제
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAction(item.id, "held")}
                      className="rounded-lg bg-[var(--admin-danger-soft)] border border-[var(--admin-danger-border)] px-2.5 py-1 text-[var(--admin-danger-text)] font-bold"
                    >
                      보류 유지
                    </button>
                  </>
                )}
                {item.status === "cleared" && (
                  <span className="flex items-center gap-1 text-[var(--admin-success-text)] font-semibold">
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
