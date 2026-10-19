import React from "react";
import { BarChart3 } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { BarChart } from "@/components/admin/charts/BarChart";

export interface DailyPoint {
  date: string;
  visitors: number | null;
  leads: number;
  won: number;
}

export interface OpsDailyChartProps {
  daily: DailyPoint[];
  analyticsTruncated?: boolean;
}

export const OpsDailyChart: React.FC<OpsDailyChartProps> = ({
  daily,
  analyticsTruncated,
}) => {
  const { t } = useI18n();

  const totalLeads = daily.reduce((acc, d) => acc + d.leads, 0);
  const totalWon = daily.reduce((acc, d) => acc + d.won, 0);
  const hasVisitors = daily.some((d) => d.visitors != null);
  const totalVisitors = hasVisitors
    ? daily.reduce((acc, d) => acc + (d.visitors ?? 0), 0)
    : null;

  const isEmpty = totalLeads === 0 && totalWon === 0 && (totalVisitors === 0 || totalVisitors === null);

  const chartData = daily.map((d) => ({
    label: d.date,
    value: d.leads,
    subValue: d.won,
  }));

  return (
    <div className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--admin-card-border)] pb-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-[var(--admin-accent-text)]" />
          <h3 className="text-sm font-bold text-[var(--admin-text-main)]">
            {t("opsDashboard.dailyChartTitle")}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--admin-text-muted)]">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#0284c7]" />
            <span>{t("opsDashboard.kpiLeads")} ({totalLeads.toLocaleString()})</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[var(--admin-success)]" />
            <span>{t("opsDashboard.kpiWon")} ({totalWon.toLocaleString()})</span>
          </div>
          {hasVisitors ? (
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--admin-warning-text)]" />
              <span>
                {t("opsDashboard.kpiVisitors")} ({totalVisitors?.toLocaleString()})
                {analyticsTruncated && ` (${t("opsDashboard.analyticsTruncatedNotice")})`}
              </span>
            </div>
          ) : (
            <span className="text-[11px] text-[var(--admin-text-muted)]">
              {t("opsDashboard.branchVisitorNotice")}
            </span>
          )}
        </div>
      </div>

      <div className="pt-4">
        {isEmpty ? (
          <div className="py-12 text-center text-xs text-[var(--admin-text-muted)]">
            {t("opsDashboard.emptySection")}
          </div>
        ) : (
          <BarChart data={chartData} height={180} barColor="#0284c7" />
        )}
      </div>
    </div>
  );
};
export default OpsDailyChart;
