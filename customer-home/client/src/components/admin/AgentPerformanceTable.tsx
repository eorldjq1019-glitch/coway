import React from "react";
import { ymdKst } from "@shared/kst";
import { useI18n } from "@/lib/i18n/useI18n";
import { Award, Download } from "lucide-react";

export interface AgentPerformance {
  agentId?: string;
  userId?: string;
  agentName?: string;
  name?: string;
  assignedCount?: number;
  assigned?: number;
  wonCount?: number;
  won?: number;
  conversionRate: number;
  avgResponseMinutes?: number | null;
  firstResponseMedianMin?: number | null;
  within30Rate?: number | null;
  slaComplianceRate: number | null;
  over24hCount?: number;
}

export interface AgentPerformanceTableProps {
  data: AgentPerformance[];
  loading?: boolean;
}

function formatResponseMin(min: number | null | undefined): string {
  if (min == null) return "—";
  if (min >= 60) {
    const h = Math.floor(min / 60);
    const m = Math.round(min % 60);
    return m > 0 ? `${h}시간 ${m}분` : `${h}시간`;
  }
  return `${min}분`;
}

export const AgentPerformanceTable: React.FC<AgentPerformanceTableProps> = ({
  data,
  loading,
}) => {
  const { t } = useI18n();

  const handleExportCsv = () => {
    if (data.length === 0) return;
    const header = [
      t("opsDashboard.agentRankTitle"),
      t("opsDashboard.agentName"),
      t("opsDashboard.agentAssigned"),
      t("opsDashboard.agentWon"),
      t("opsDashboard.agentConversion"),
      t("opsDashboard.agentFirstResponse"),
      t("opsDashboard.agentWithin30"),
      t("opsDashboard.agentSla"),
      t("opsDashboard.agentOver24h"),
    ].join(",");

    const rows = data.map((d, idx) => {
      const name = d.name ?? d.agentName ?? "";
      const assigned = d.assigned ?? d.assignedCount ?? 0;
      const won = d.won ?? d.wonCount ?? 0;
      const median = formatResponseMin(d.firstResponseMedianMin ?? d.avgResponseMinutes);
      const w30 = d.within30Rate != null ? `${d.within30Rate}%` : "—";
      const sla = d.slaComplianceRate != null ? `${d.slaComplianceRate}%` : "—";
      const o24 = d.over24hCount != null ? `${d.over24hCount}건` : "0건";
      return [
        idx + 1,
        `"${name}"`,
        assigned,
        won,
        `${d.conversionRate}%`,
        `"${median}"`,
        `"${w30}"`,
        `"${sla}"`,
        `"${o24}"`,
      ].join(",");
    });

    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" + [header, ...rows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `coway_agent_performance_${ymdKst()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return (
      <div className="space-y-3 rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-5">
        <div className="h-4 w-40 animate-pulse rounded bg-[var(--admin-card-border)]" />
        <div className="space-y-2 pt-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-10 w-full animate-pulse rounded-xl bg-[var(--admin-card-border)]" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-4 shadow-sm">
      <div className="flex items-center justify-between border-b border-[var(--admin-card-border)] pb-3">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-[var(--admin-accent-text)]" />
          <h3 className="text-sm font-bold text-[var(--admin-text-main)]">{t("opsDashboard.agentRankTitle")}</h3>
        </div>
        <button
          onClick={handleExportCsv}
          disabled={data.length === 0}
          className="flex items-center gap-1.5 rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)] disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5 text-[var(--admin-accent-text)]" />
          <span>{t("opsDashboard.exportCsv")}</span>
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-[var(--admin-text-main)] admin-mtable">
          <thead className="border-b border-[var(--admin-card-border)] text-[11px] font-semibold text-[var(--admin-text-muted)]">
            <tr>
              <th className="py-2.5 pl-2 pr-2">#</th>
              <th className="py-2.5 px-2">{t("opsDashboard.agentName")}</th>
              <th className="py-2.5 px-2 text-right">{t("opsDashboard.agentAssigned")}</th>
              <th className="py-2.5 px-2 text-right">{t("opsDashboard.agentWon")}</th>
              <th className="py-2.5 px-2 text-right">{t("opsDashboard.agentConversion")}</th>
              <th className="py-2.5 px-2 text-right">{t("opsDashboard.agentFirstResponse")}</th>
              <th className="py-2.5 px-2 text-right">{t("opsDashboard.agentWithin30")}</th>
              <th className="py-2.5 px-2 text-right">{t("opsDashboard.agentSla")}</th>
              <th className="py-2.5 pr-2 pl-2 text-right">{t("opsDashboard.agentOver24h")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--admin-card-border)]">
            {data.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-xs text-[var(--admin-text-muted)]">
                  {t("opsDashboard.emptySection")}
                </td>
              </tr>
            ) : (
              data.map((agent, idx) => {
                const id = agent.userId ?? agent.agentId ?? String(idx);
                const name = agent.name ?? agent.agentName ?? "";
                const assigned = agent.assigned ?? agent.assignedCount ?? 0;
                const won = agent.won ?? agent.wonCount ?? 0;
                const median = formatResponseMin(agent.firstResponseMedianMin ?? agent.avgResponseMinutes);
                const w30 = agent.within30Rate != null ? `${agent.within30Rate}%` : "—";
                const sla = agent.slaComplianceRate != null ? `${agent.slaComplianceRate}%` : "—";
                const o24 = agent.over24hCount ?? 0;

                return (
                  <tr key={id} className="hover:bg-[var(--admin-accent-glow)]">
                    <td data-label="순위" className="py-2.5 pl-2 pr-2 font-bold text-[var(--admin-text-muted)]">{idx + 1}</td>
                    <td data-label={t("opsDashboard.agentName")} className="py-2.5 px-2 font-semibold text-[var(--admin-text-main)]">{name}</td>
                    <td data-label={t("opsDashboard.agentAssigned")} className="py-2.5 px-2 text-right text-[var(--admin-text-muted)]">{assigned}건</td>
                    <td data-label={t("opsDashboard.agentWon")} className="py-2.5 px-2 text-right font-bold text-[var(--admin-accent-text)]">{won}건</td>
                    <td data-label={t("opsDashboard.agentConversion")} className="py-2.5 px-2 text-right font-semibold text-[var(--admin-accent-text)]">{agent.conversionRate}%</td>
                    <td data-label={t("opsDashboard.agentFirstResponse")} className="py-2.5 px-2 text-right text-[var(--admin-text-muted)]">{median}</td>
                    <td data-label={t("opsDashboard.agentWithin30")} className="py-2.5 px-2 text-right font-medium text-[var(--admin-warning-text)]">{w30}</td>
                    <td data-label={t("opsDashboard.agentSla")} className="py-2.5 px-2 text-right font-medium text-[var(--admin-success)]">{sla}</td>
                    <td data-label={t("opsDashboard.agentOver24h")} className="py-2.5 pr-2 pl-2 text-right text-[var(--admin-text-muted)]">{o24}건</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
export default AgentPerformanceTable;
