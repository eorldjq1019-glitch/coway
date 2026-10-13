import React, { useState } from "react";
import { AlertTriangle, CheckCircle, Clock, ShieldCheck, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { PARTNER_OPS_TEXT } from "@/lib/partnerOpsText";

export interface AttributionDisputeItem {
  id: string;
  phone: string;
  firstCode: string;
  lastCode: string;
  rule: "first" | "last";
  status: "open" | "resolved";
  resolvedCode?: string;
  createdAt: string;
  existingId?: string;
  samePhone?: boolean;
}

export interface AttributionDisputesProps {
  className?: string;
}

export const AttributionDisputes: React.FC<AttributionDisputesProps> = ({ className = "" }) => {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const disputesQuery = trpc.partnerSettlement.listDisputes.useQuery();
  const disputes = (disputesQuery.data || []) as unknown as AttributionDisputeItem[];

  const resolveMutation = trpc.partnerSettlement.resolveDispute.useMutation({
    onSuccess: (_, vars) => {
      utils.partnerSettlement.listDisputes.invalidate();
      toast.success(`${vars.resolvedCode} 코드로 기여 귀속이 최종 확정되었습니다.`);
    },
    onError: (err) => toast.error(err.message || "분쟁 판정 처리 실패"),
  });

  const handleResolve = (disputeId: string, chosenCode: string) => {
    resolveMutation.mutate({ disputeId, resolvedCode: chosenCode });
  };

  return (
    <div className={`rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-5 text-xs text-[var(--admin-text-main)] space-y-4 ${className}`}>
      <div className="flex items-center justify-between border-b border-[var(--admin-card-border)] pb-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-[var(--admin-warning-text)]" />
          <div>
            <h4 className="text-sm font-bold text-[var(--admin-text-main)]">{t("dispute.title")}</h4>
            <p className="text-[11px] text-[var(--admin-text-muted)]">{t("dispute.subtitle")}</p>
          </div>
        </div>
        <span className="rounded-full bg-[var(--admin-warning-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--admin-warning-text)] ring-1 ring-[var(--admin-warning-border)]">
          {disputes.filter((d) => d.status === "open").length} {t("dispute.activeCount")}
        </span>
      </div>

      <div className="space-y-2.5">
        {disputes.length === 0 ? (
          <div className="py-6 text-center text-[var(--admin-text-muted)]">
            <CheckCircle className="mx-auto h-6 w-6 text-[var(--admin-success-text)] mb-1" />
            <p>{t("dispute.noDisputes")}</p>
          </div>
        ) : (
          disputes.map((item) => (
            <div
              key={item.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-bg)] p-3.5 gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-[var(--admin-text-main)] font-bold">{item.phone}</span>
                  <span className="rounded bg-[var(--admin-card)] px-2 py-0.5 text-[10px] text-[var(--admin-text-muted)]">
                    기본 정책: {item.rule === "first" ? "최초 유입(First Touch)" : "최종 유입(Last Touch)"}
                  </span>
                  {item.samePhone && (
                    <span className="text-[11px] text-[var(--admin-success-text)] font-medium">
                      {PARTNER_OPS_TEXT.disputeSamePhone}
                    </span>
                  )}
                  {item.existingId && (
                    <span className="text-[11px] text-[var(--admin-text-muted)]">
                      {PARTNER_OPS_TEXT.disputeLeadId(item.existingId)}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[var(--admin-text-muted)] flex items-center gap-3">
                  <span>최초 추천인: <strong className="text-[var(--admin-accent-text)]">{item.firstCode}</strong></span>
                  <span>최종 추천인: <strong className="text-[var(--admin-warning-text)]">{item.lastCode}</strong></span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {item.status === "open" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleResolve(item.id, item.firstCode)}
                      disabled={resolveMutation.isPending}
                      className="rounded-lg bg-[var(--admin-accent)] px-2.5 py-1 text-[11px] font-bold text-[var(--admin-on-accent)] hover:opacity-90 disabled:opacity-50"
                    >
                      최초 코드({item.firstCode}) 귀속
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolve(item.id, item.lastCode)}
                      disabled={resolveMutation.isPending}
                      className="rounded-lg bg-[var(--admin-warning)] px-2.5 py-1 text-[11px] font-bold text-[var(--admin-on-accent)] hover:opacity-90 disabled:opacity-50"
                    >
                      최종 코드({item.lastCode}) 귀속
                    </button>
                  </>
                ) : (
                  <span className="flex items-center gap-1 text-[var(--admin-success-text)] font-bold text-[11px]">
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
