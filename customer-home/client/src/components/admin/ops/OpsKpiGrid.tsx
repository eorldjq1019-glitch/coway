import React from "react";
import {
  HelpCircle,
  Inbox,
  TrendingUp,
  Percent,
  Clock,
  Timer,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export interface OpsKpiData {
  leads: number;
  won: number;
  conversionRate: number;
  firstResponseMedianMin: number | null;
  within30Rate: number | null;
  slaComplianceRate: number | null;
  over24hCount: number;
  unanswered: number;
  visitors: number | null;
  visitorsApprox?: boolean;
}

export interface OpsKpiGridProps {
  data: OpsKpiData;
  analyticsTruncated?: boolean;
}

function formatMinutes(min: number | null): string {
  if (min == null) return "—";
  if (min >= 60) {
    const h = Math.floor(min / 60);
    const m = Math.round(min % 60);
    return m > 0 ? `${h}시간 ${m}분` : `${h}시간`;
  }
  return `${min}분`;
}

export const OpsKpiGrid: React.FC<OpsKpiGridProps> = ({
  data,
  analyticsTruncated,
}) => {
  const { t } = useI18n();

  const cards = [
    {
      title: t("opsDashboard.kpiLeads"),
      value: `${data.leads.toLocaleString()}${t("opsDashboard.cases")}`,
      sub: null,
      tooltip: t("opsDashboard.kpiLeadsTooltip"),
      icon: Inbox,
      color: "var(--admin-accent-text)",
    },
    {
      title: t("opsDashboard.kpiWon"),
      value: `${data.won.toLocaleString()}${t("opsDashboard.cases")}`,
      sub: null,
      tooltip: t("opsDashboard.kpiWonTooltip"),
      icon: TrendingUp,
      color: "var(--admin-success-text)",
    },
    {
      title: t("opsDashboard.kpiConversion"),
      value: `${data.conversionRate}%`,
      sub: null,
      tooltip: t("opsDashboard.kpiConversionTooltip"),
      icon: Percent,
      color: "var(--admin-accent-text)",
    },
    {
      title: t("opsDashboard.kpiFirstResponse"),
      value: formatMinutes(data.firstResponseMedianMin),
      sub: (data.over24hCount > 0 || data.unanswered > 0)
        ? `${t("opsDashboard.over24hCount", { count: data.over24hCount })} · ${t("opsDashboard.unanswered", { count: data.unanswered })}`
        : null,
      tooltip: t("opsDashboard.kpiFirstResponseTooltip"),
      icon: Clock,
      color: "var(--admin-text-main)",
    },
    {
      title: t("opsDashboard.kpiWithin30"),
      value: data.within30Rate != null ? `${data.within30Rate}%` : "—",
      sub: null,
      tooltip: t("opsDashboard.kpiWithin30Tooltip"),
      icon: Timer,
      color: "var(--admin-warning-text)",
    },
    {
      title: t("opsDashboard.kpiSla"),
      value: data.slaComplianceRate != null ? `${data.slaComplianceRate}%` : "—",
      sub: null,
      tooltip: t("opsDashboard.kpiSlaTooltip"),
      icon: ShieldCheck,
      color: "var(--admin-success-text)",
    },
    {
      title: t("opsDashboard.kpiVisitors"),
      value: data.visitors != null ? `${data.visitors.toLocaleString()}${t("opsDashboard.persons")}` : null,
      sub: data.visitors == null
        ? t("opsDashboard.branchVisitorNotice")
        : analyticsTruncated
        ? t("opsDashboard.analyticsTruncatedNotice")
        : null,
      tooltip: t("opsDashboard.kpiVisitorsTooltip"),
      icon: Users,
      color: "var(--admin-accent-text)",
      isVisitor: true,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
      {cards.map((c, i) => {
        const Icon = c.icon;
        return (
          <div
            key={i}
            className="flex flex-col justify-between rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-3 shadow-sm"
          >
            <div className="flex items-center justify-between text-[var(--admin-text-muted)]">
              <span className="text-xs font-semibold">{c.title}</span>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button type="button" className="text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]">
                    <HelpCircle className="h-3 w-3" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-xs text-xs">
                  {c.tooltip}
                </TooltipContent>
              </Tooltip>
            </div>

            <div className="my-2">
              {c.value != null ? (
                <div className="text-lg font-extrabold text-[var(--admin-text-main)]" style={{ color: c.color }}>
                  {c.value}
                </div>
              ) : (
                <div className="text-xs font-medium text-[var(--admin-text-muted)]">
                  {c.sub}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between text-[11px] text-[var(--admin-text-muted)]">
              {c.value != null && c.sub ? <span>{c.sub}</span> : <span />}
              <Icon className="h-3.5 w-3.5 opacity-60" style={{ color: c.color }} />
            </div>
          </div>
        );
      })}
    </div>
  );
};
export default OpsKpiGrid;
