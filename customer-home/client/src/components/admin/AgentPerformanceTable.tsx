import React from "react";
import { useI18n } from "@/lib/i18n/useI18n";
import { Award, Download, Users, Clock } from "lucide-react";

export interface AgentPerformance {
  agentId: string;
  agentName: string;
  assignedCount: number;
  wonCount: number;
  conversionRate: number;
  avgResponseMinutes: number;
  slaComplianceRate: number;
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
        `${d.avgResponseMinutes}분`,
        `${d.slaComplianceRate}%`,
      ].join(",")
    );

    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" + [header, ...rows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `coway_agent_performance_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return (
      <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur-sm">
        <div className="h-4 w-40 animate-pulse rounded bg-slate-800" />
        <div className="space-y-2 pt-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-10 w-full animate-pulse rounded-xl bg-slate-800/60" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 shadow-sm backdrop-blur-sm">
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-cyan-400" />
          <h3 className="text-sm font-bold text-slate-100">{t("reports.agentRankTitle")}</h3>
        </div>
        <button
          onClick={handleExportCsv}
          disabled={data.length === 0}
          className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-slate-700 hover:text-white disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5 text-cyan-400" />
          <span>{t("reports.exportCsv")}</span>
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-300">
          <thead className="border-b border-slate-800 bg-slate-950/40 text-[11px] font-semibold text-slate-400">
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
          <tbody className="divide-y divide-slate-800/60">
            {data.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-6 text-center text-slate-500">
                  {t("reports.noAgentData")}
                </td>
              </tr>
            ) : (
              data.map((agent, idx) => {
                const rankBadge =
                  idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}`;
                return (
                  <tr key={agent.agentId} className="hover:bg-slate-800/30">
                    <td className="py-2.5 pl-3 pr-2 font-bold text-slate-300">{rankBadge}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-100">{agent.agentName}</td>
                    <td className="py-2.5 px-3 text-slate-300">{agent.assignedCount}건</td>
                    <td className="py-2.5 px-3 font-bold text-cyan-300">{agent.wonCount}건</td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full bg-cyan-400"
                            style={{ width: `${Math.min(100, agent.conversionRate)}%` }}
                          />
                        </div>
                        <span className="font-semibold text-cyan-400">{agent.conversionRate}%</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-300">{agent.avgResponseMinutes}분</td>
                    <td className="py-2.5 pr-3 pl-2">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          agent.slaComplianceRate >= 90
                            ? "bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/30"
                            : agent.slaComplianceRate >= 70
                            ? "bg-amber-500/10 text-amber-400 ring-1 ring-amber-500/30"
                            : "bg-rose-500/10 text-rose-400 ring-1 ring-rose-500/30"
                        }`}
                      >
                        {agent.slaComplianceRate}%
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
