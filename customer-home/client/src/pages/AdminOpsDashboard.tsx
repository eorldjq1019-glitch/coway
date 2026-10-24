import React, { useState, useEffect } from "react";
import AdminShell from "./AdminShell";
import { AdminProtected } from "./AdminAuth";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { ExperienceState } from "@/components/ExperienceState";
import { AlertTriangle, Smartphone, Monitor } from "lucide-react";
import { OpsRangeBar } from "@/components/admin/ops/OpsRangeBar";
import { OpsKpiGrid } from "@/components/admin/ops/OpsKpiGrid";
import { OpsDailyChart } from "@/components/admin/ops/OpsDailyChart";
import { OpsChannelTable } from "@/components/admin/ops/OpsChannelTable";
import { OpsProductTable } from "@/components/admin/ops/OpsProductTable";
import { AgentPerformanceTable } from "@/components/admin/AgentPerformanceTable";
import { FunnelBars } from "@/components/admin/charts/FunnelBars";
import {
  getPresetRange,
  parseOpsQueryParams,
  syncOpsUrl,
} from "@/components/admin/ops/opsRange";
import { unitDisplayName } from "@shared/branchTypes";

function OpsDashboardContent() {
  const { t } = useI18n();
  const me = trpc.admin.me.useQuery();
  const userRole = me.data?.role ?? "agent";
  const canSelectBranch = userRole === "president" || userRole === "super_admin";

  const unitsQuery = trpc.adminOps.organizationUnits.useQuery(undefined, { enabled: canSelectBranch });
  const branches = (unitsQuery.data ?? []).map((u: any) => ({ id: u.id, name: unitDisplayName(u) }));

  const [dateRange, setDateRange] = useState(() => {
    const init = typeof window !== "undefined" ? parseOpsQueryParams(window.location.search) : {};
    const defaultR = getPresetRange("last30");
    return {
      from: init.from || defaultR.from,
      to: init.to || defaultR.to,
      branchId: init.branchId,
    };
  });
  const [rangeNotice, setRangeNotice] = useState<string | undefined>();

  const handleRangeChange = (from: string, to: string, notice?: string) => {
    setDateRange((prev) => ({ ...prev, from, to }));
    setRangeNotice(notice);
    syncOpsUrl({ from, to, branchId: dateRange.branchId });
  };

  const handleBranchChange = (branchId: string | undefined) => {
    setDateRange((prev) => ({ ...prev, branchId }));
    syncOpsUrl({ from: dateRange.from, to: dateRange.to, branchId });
  };

  const summaryQuery = trpc.opsDashboard.summary.useQuery(
    {
      from: dateRange.from,
      to: dateRange.to,
      branchId: canSelectBranch ? dateRange.branchId : undefined,
    },
    { refetchIntervalInBackground: false }
  );

  const data = summaryQuery.data;

  return (
    <AdminShell eyebrow={t("opsDashboard.eyebrow")} title={t("opsDashboard.title")}>
      <div className="space-y-5">
        <OpsRangeBar
          from={dateRange.from}
          to={dateRange.to}
          branchId={dateRange.branchId}
          branches={branches}
          canSelectBranch={canSelectBranch}
          onRangeChange={handleRangeChange}
          onBranchChange={handleBranchChange}
          onRefresh={() => summaryQuery.refetch()}
          isFetching={summaryQuery.isFetching}
          notice={rangeNotice}
        />

        {data?.leadTruncated && (
          <div className="flex items-center gap-2 rounded-xl border border-[var(--admin-warning-border)] bg-[var(--admin-warning-soft)] p-3 text-xs font-semibold text-[var(--admin-warning-text)]">
            <AlertTriangle className="h-4 w-4 flex-shrink-0" />
            <span>{t("opsDashboard.leadTruncatedWarning")}</span>
          </div>
        )}

        {summaryQuery.isLoading ? (
          <ExperienceState
            kind="loading"
            title={t("opsDashboard.loading")}
            description={t("opsDashboard.desc")}
          />
        ) : summaryQuery.isError ? (
          <ExperienceState
            kind="error"
            title={t("opsDashboard.errorTitle")}
            description={summaryQuery.error.message || t("opsDashboard.errorTitle")}
            actionLabel={t("opsDashboard.retry")}
            onAction={() => summaryQuery.refetch()}
          />
        ) : !data ? null : (
          <>
            {/* 1. KPI 7칸 */}
            <OpsKpiGrid data={data.kpi} analyticsTruncated={data.analyticsTruncated} />

            {/* 2. 일별 추이 */}
            <OpsDailyChart daily={data.daily} analyticsTruncated={data.analyticsTruncated} />

            {/* 3. 전환 단계 */}
            <div className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-4 shadow-sm">
              <h3 className="mb-3 text-sm font-bold text-[var(--admin-text-main)]">
                {t("opsDashboard.funnelTitle")}
              </h3>
              <FunnelBars data={data.funnel} />
            </div>

            {/* 4. 유입 경로별 표 */}
            <OpsChannelTable channels={data.channels} />

            {/* 5. 상담원 순위 */}
            <AgentPerformanceTable data={data.agents} loading={false} />

            {/* 6. 제품별 상위 20 */}
            <OpsProductTable products={data.products} />

            {/* 7. 기기 */}
            <div className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-4 shadow-sm">
              <h3 className="mb-3 text-sm font-bold text-[var(--admin-text-main)]">
                {t("opsDashboard.devicesTitle")}
              </h3>
              {data.devices ? (
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-center justify-between rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-bg)] p-3">
                    <div className="flex items-center gap-2">
                      <Smartphone className="h-4 w-4 text-[var(--admin-accent-text)]" />
                      <span className="text-xs font-semibold">{t("opsDashboard.mobile")}</span>
                    </div>
                    <span className="text-sm font-bold text-[var(--admin-text-main)]">{data.devices.mobile}%</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-bg)] p-3">
                    <div className="flex items-center gap-2">
                      <Monitor className="h-4 w-4 text-[var(--admin-accent-text)]" />
                      <span className="text-xs font-semibold">{t("opsDashboard.desktop")}</span>
                    </div>
                    <span className="text-sm font-bold text-[var(--admin-text-main)]">{data.devices.desktop}%</span>
                  </div>
                </div>
              ) : (
                <div className="py-4 text-center text-xs text-[var(--admin-text-muted)]">
                  {t("opsDashboard.branchVisitorNotice")}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </AdminShell>
  );
}

export default function AdminOpsDashboard() {
  return (
    <AdminProtected menuId="insights">
      <OpsDashboardContent />
    </AdminProtected>
  );
}
