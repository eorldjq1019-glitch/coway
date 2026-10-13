import React from "react";
import { ymdKst } from "@shared/kst";
import { useI18n } from "@/lib/i18n/useI18n";
import { Award, Download, Users, Clock } from "lucide-react";

export interface AgentPerformance {
  agentId: string;
  agentName: string;
  assignedCount: number;
  wonCount: number;
  conversionRate: number;
  avgResponseMinutes: number | null;
  slaComplianceRate: number | null;
}

export interface AgentPerformanceTableProps {
  data: AgentPerformance[];
  loading?: boolean;
}

export const AgentPerformanceTable: React.FC<AgentPerformanceTableProps> = ({
  data,
  loading,
}) => {
  const { t } = useI18n();

  const handleExportCsv = () => {
    if (data.length === 0) return;
    const header = [
      t("reports.rank"),
      t("reports.agentName"),
      t("reports.assigned"),
      t("reports.won"),
      t("reports.conversion"),
      t("reports.avgResponse"),
      t("reports.slaCompliance"),
    ].join(",");

    const rows = data.map((d, idx) =>
      [
        idx + 1,
        `"${d.agentName}"`,
        d.assignedCount,
        d.wonCount,
        `${d.conversionRate}%`,
        d.avgResponseMinutes == null ? "—" : `${d.avgResponseMinutes}분`,
        d.slaComplianceRate == null ? "—" : `${d.slaComplianceRate}%`,
      ].join(",")
    );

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
            <div key={i} className="h-10 w-full animate-pulse rounded-xl bg-[var(--admin-card)]" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-5 shadow-sm">
      <div className="flex items-center justify-between border-b border-[var(--admin-card-border)] pb-3">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-[var(--admin-accent-text)]" />
          <h3 className="text-sm font-bold text-[var(--admin-text-main)]">{t("reports.agentRankTitle")}</h3>
        </div>
        <button
          onClick={handleExportCsv}
          disabled={data.length === 0}
          className="flex items-center gap-1.5 rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-3 py-1.5 text-xs font-semibold text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)] disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5 text-[var(--admin-accent-text)]" />
          <span>{t("reports.exportCsv")}</span>
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-[var(--admin-text-main)]">
          <thead className="border-b border-[var(--admin-card-border)] bg-[var(--admin-card)] text-[11px] font-semibold text-[var(--admin-text-muted)]">
            <tr>
              <th className="py-2.5 pl-3 pr-2">{t("reports.rank")}</th>
              <th className="py-2.5 px-3">{t("reports.agentName")}</th>
              <th className="py-2.5 px-3">{t("reports.assigned")}</th>
              <th className="py-2.5 px-3">{t("reports.won")}</th>
              <th className="py-2.5 px-3">{t("reports.conversion")}</th>
              <th className="py-2.5 px-3">{t("reports.avgResponse")}</th>
              <th className="py-2.5 pr-3 pl-2">{t("reports.slaCompliance")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--admin-card-border)]">
            {data.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-6 text-center text-[var(--admin-text-muted)]">
                  {t("reports.noAgentData")}
                </td>
              </tr>
            ) : (
              data.map((agent, idx) => {
                const rankBadge =
                  idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}`;
                return (
                  <tr key={agent.agentId} className="hover:bg-[var(--admin-accent-glow)]">
                    <td className="py-2.5 pl-3 pr-2 font-bold text-[var(--admin-text-muted)]">{rankBadge}</td>
                    <td className="py-2.5 px-3 font-semibold text-[var(--admin-text-main)]">{agent.agentName}</td>
                    <td className="py-2.5 px-3 text-[var(--admin-text-muted)]">{agent.assignedCount}건</td>
                    <td className="py-2.5 px-3 font-bold text-[var(--admin-accent-text)]">{agent.wonCount}건</td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-14 overflow-hidden rounded-full bg-[var(--admin-card-border)]">
                          <div
                            className="h-full bg-[var(--admin-accent)]"
                            style={{ width: `${Math.min(100, agent.conversionRate)}%` }}
                          />
                        </div>
                        <span className="font-semibold text-[var(--admin-accent-text)]">{agent.conversionRate}%</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-[var(--admin-text-muted)]">{agent.avgResponseMinutes == null ? "—" : `${agent.avgResponseMinutes}분`}</td>
                    <td className="py-2.5 pr-3 pl-2">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${
                          agent.slaComplianceRate == null ? "text-[var(--admin-text-muted)]" : agent.slaComplianceRate >= 90
                            ? "bg-[var(--admin-success-soft)] text-[var(--admin-success-text)] ring-1 ring-[var(--admin-success-border)]"
                            : agent.slaComplianceRate >= 70
                            ? "bg-[var(--admin-warning-soft)] text-[var(--admin-warning-text)] ring-1 ring-[var(--admin-warning-border)]"
                            : "bg-[var(--admin-danger-soft)] text-[var(--admin-danger-text)] ring-1 ring-[var(--admin-danger-border)]"
                        }`}
                      >
                        {agent.slaComplianceRate == null ? "—" : `${agent.slaComplianceRate}%`}
                      </span>
                    </td>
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
