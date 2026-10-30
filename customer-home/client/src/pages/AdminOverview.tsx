import React, { useState, useMemo } from "react";
import { Link } from "wouter";
import { RefreshCw, ChevronRight, BarChart3, Building2 } from "lucide-react";
import AdminShell from "./AdminShell";
import { trpc } from "@/lib/trpc";
import { usePollInterval, ADMIN_POLL_INTERVALS } from "@/lib/adminPolling";
import { OverviewCards } from "@/components/admin/overview/OverviewCards";
import { UnansweredLeadsCard } from "@/components/admin/overview/UnansweredLeadsCard";
import { GroupedBarChart } from "@/components/admin/charts/GroupedBarChart";
import { HBarChart } from "@/components/admin/charts/HBarChart";
import { adminPath } from "@/lib/adminPath";
import { isWon } from "@shared/leadOutcome";
import { useI18n } from "@/lib/i18n/useI18n";

export default function AdminOverview() {
  const { t } = useI18n();
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const pollInterval = usePollInterval(ADMIN_POLL_INTERVALS.DASHBOARD_METRICS);
  const liveQuery = trpc.adminOpsMetrics.getLiveMetrics.useQuery(undefined, {
    refetchInterval: pollInterval,
    refetchIntervalInBackground: false,
  });

  const overviewQuery = trpc.overview.summary.useQuery(
    { days },
    { staleTime: 600_000, refetchInterval: false }
  );

  const requestsQuery = trpc.adminOps.consultationRequests.useQuery(undefined, {
    retry: false,
    refetchInterval: false,
  });

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([
        overviewQuery.refetch(),
        liveQuery.refetch(),
        requestsQuery.refetch(),
      ]);
    } finally {
      setIsRefreshing(false);
    }
  };

  const unansweredLeads = useMemo(() => {
    const raw = requestsQuery.data;
    if (!Array.isArray(raw)) return [];
    const thirtyMinAgo = Date.now() - 30 * 60 * 1000;
    return raw
      .filter((d: any) => {
        if (d.status === "deleted" || d.isPurged === true) return false;
        const cTime = d.createdAt ? new Date(d.createdAt).getTime() : 0;
        const isNewOrUnassigned =
          d.leadStage === "new" ||
          !d.leadStage ||
          (!d.assigneeId && !d.assignedToUserId && !isWon(d) && d.leadStage !== "lost");
        return isNewOrUnassigned && cTime > 0 && cTime < thirtyMinAgo;
      })
      .slice(0, 5)
      .map((d: any) => ({
        id: d.id,
        name: d.customerName || d.name,
        phone: d.phone,
        createdAt: d.createdAt,
        branchName: d.branchName,
      }));
  }, [requestsQuery.data]);

  const dailyChartData = useMemo(() => {
    const items = overviewQuery.data?.daily;
    if (!Array.isArray(items)) return [];
    return items.map((it) => ({
      label: it.date,
      leads: it.leads,
      contracts: it.contracts,
    }));
  }, [overviewQuery.data?.daily]);

  return (
    <AdminShell eyebrow="OPERATIONS" title="전체 지점 현황">
      <div className="space-y-6">
        {overviewQuery.data?.truncated === true && (
          <p className="text-xs text-[var(--admin-text-muted)]">{t("opsDashboard.overviewTruncatedNotice")}</p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[var(--admin-text-muted)]">조회 기간:</span>
            {([7, 30, 90] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors border ${
                  days === d
                    ? "bg-[var(--admin-accent-soft,var(--admin-card-border))] text-[var(--admin-accent-text)] border-[var(--admin-accent-text)]"
                    : "bg-[var(--admin-card)] text-[var(--admin-text-muted)] border-[var(--admin-card-border)] hover:bg-[var(--admin-bg)]"
                }`}
              >
                {d}일
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-3 py-1.5 text-xs font-semibold text-[var(--admin-text-main)] hover:bg-[var(--admin-bg)] transition-colors"
          >
            <RefreshCw size={13} className={isRefreshing ? "animate-spin" : ""} />
            <span>새로고침</span>
          </button>
        </div>

        <OverviewCards
          liveMetrics={liveQuery.data}
          monthSummary={overviewQuery.data?.month}
        />

        <UnansweredLeadsCard leads={unansweredLeads} />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-4 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <BarChart3 size={16} className="text-[var(--admin-accent-text)]" />
                <h3 className="text-sm font-bold text-[var(--admin-text-main)]">
                  일별 상담 및 계약 추이 ({days}일)
                </h3>
              </div>
              <Link
                href={adminPath("/insights")}
                className="text-xs text-[var(--admin-accent-text)] hover:underline flex items-center gap-1"
              >
                상담 성과 분석 <ChevronRight size={14} />
              </Link>
            </div>
            <GroupedBarChart data={dailyChartData} height={200} />
          </div>

          <div className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-4 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Building2 size={16} className="text-[var(--admin-accent-text)]" />
                <h3 className="text-sm font-bold text-[var(--admin-text-main)]">
                  지점별 성과 ({days}일 기준)
                </h3>
              </div>
              <Link
                href={adminPath("/branches")}
                className="text-xs text-[var(--admin-accent-text)] hover:underline flex items-center gap-1"
              >
                지점·조직 관리 <ChevronRight size={14} />
              </Link>
            </div>
            <HBarChart data={overviewQuery.data?.byBranch ?? []} />
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
