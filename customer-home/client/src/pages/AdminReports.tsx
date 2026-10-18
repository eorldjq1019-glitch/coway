import React, { useMemo, useState } from "react";
import { visitorRange } from "@/lib/visitorRange";
import { STAFF_TEXT } from "@/lib/staffText";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { AdminProtected } from "./AdminAuth";
import AdminShell from "./AdminShell";
import { FunnelChart } from "@/components/admin/FunnelChart";
import { AgentPerformanceTable } from "@/components/admin/AgentPerformanceTable";
import { AppointmentCalendar } from "@/components/admin/AppointmentCalendar";
import { EstimateEditor } from "@/components/admin/EstimateEditor";
import { ExperienceState } from "@/components/ExperienceState";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { TrendingUp, Users, Target, ShieldCheck, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

function ReportsContent() {
  const { t } = useI18n();
  const me = trpc.admin.me.useQuery();
  const [range, setRange] = useState<"7d" | "30d" | "all">("30d");
  const [lastRefreshedAt, setLastRefreshedAt] = useState<Date>(() => new Date());

  const { fromDate, visitWin } = useMemo(() => {
    const days = range === "7d" ? 7 : range === "30d" ? 30 : 365;
    return {
      fromDate: range === "all" ? undefined : new Date(Date.now() - days * 24 * 3600 * 1000).toISOString(),
      visitWin: visitorRange(days, Date.now()),
    };
  }, [range]);

  const reportsQuery = trpc.leadReports.getReports.useQuery(
    fromDate ? { from: fromDate } : undefined,
    { refetchIntervalInBackground: false }
  );

  const trendQuery = trpc.leadReports.getWeeklyTrend.useQuery(undefined, {
    refetchIntervalInBackground: false,
  });

  const analyticsQuery = trpc.analytics.summary.useQuery({ app: "customer", from: visitWin.from, to: visitWin.to });

  const reportsData = reportsQuery.data;
  const trend = trendQuery.data;
  const sources = analyticsQuery.data?.sources;
  const totalSources = sources ? (sources.direct + sources.utm + sources.referral + sources.share) : 0;

  return (
    <AdminShell eyebrow="PERFORMANCE REPORTS" title="성과 분석 & 전환 퍼널 리포트">
      <div className="space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--admin-card-border)] pb-5">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--admin-accent-text)]">
              {t("reports.eyebrow")}
            </div>
            <h1 className="text-xl font-extrabold text-[var(--admin-text-main)] sm:text-2xl">
              {t("reports.pageTitle")}
            </h1>
            <p className="text-xs text-[var(--admin-text-muted)]">{t("reports.pageDesc")}</p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-1 text-xs">
              {(["7d", "30d", "all"] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setRange(r)}
                  className={`rounded-lg px-3 py-1 font-semibold transition-all ${
                    range === r ? "bg-[var(--admin-accent-glow)] text-[var(--admin-accent-text)]" : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"
                  }`}
                >
                  {r === "7d" ? t("reports.range7d") : r === "30d" ? t("reports.range30d") : t("reports.rangeAll")}
                </button>
              ))}
            </div>

            <span className="text-[11px] text-[var(--admin-text-muted)]">
              {lastRefreshedAt.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}
            </span>
            <Button variant="outline" size="sm" onClick={() => { setLastRefreshedAt(new Date()); reportsQuery.refetch(); trendQuery.refetch(); }}>
              <RefreshCw size={14} className={`mr-1 ${reportsQuery.isFetching ? "animate-spin" : ""}`} />
              {t("reports.refresh")}
            </Button>
          </div>
        </header>

        {reportsQuery.isLoading ? (
          <ExperienceState kind="loading" title="리포트 데이터 로딩 중" description="상담 지표 및 전환율을 계산하고 있습니다..." />
        ) : reportsQuery.isError ? (
          <ExperienceState
            kind="error"
            title="리포트 조회 실패"
            description={reportsQuery.error.message || "리포트 데이터를 불러오지 못했습니다."}
            actionLabel={ADMIN_STATE_TEXT.retry}
            onAction={() => { reportsQuery.refetch(); trendQuery.refetch(); }}
          />
        ) : !reportsData?.funnel?.length && !trend ? (
          <ExperienceState kind="empty" title="리포트 데이터 없음" description="선택한 기간에 집계된 상담 리포트가 없습니다." />
        ) : (
          <>
            {/* 주간 4대 KPI 요약 카드 */}
            <p style={{ fontSize: "11px", color: "var(--admin-text-muted)" }}>{STAFF_TEXT.weeklyFixed}</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-4">
            <div className="flex items-center justify-between text-[var(--admin-text-muted)]">
              <span className="text-xs font-medium">{t("reports.weeklyInbound")}</span>
              <Users className="h-4 w-4 text-[var(--admin-accent-text)]" />
            </div>
            <div className="mt-2 text-2xl font-bold text-[var(--admin-text-main)]">
              {trend?.weeklyNew ?? 0}<span className="text-xs font-normal text-[var(--admin-text-muted)] ml-1">건</span>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-4">
            <div className="flex items-center justify-between text-[var(--admin-text-muted)]">
              <span className="text-xs font-medium">{t("reports.weeklyContracts")}</span>
              <TrendingUp className="h-4 w-4 text-[var(--admin-success)]" />
            </div>
            <div className="mt-2 text-2xl font-bold text-[var(--admin-success)]">
              {trend?.weeklyWon ?? 0}<span className="text-xs font-normal text-[var(--admin-text-muted)] ml-1">건</span>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-4">
            <div className="flex items-center justify-between text-[var(--admin-text-muted)]">
              <span className="text-xs font-medium">{t("reports.weeklyConversion")}</span>
              <Target className="h-4 w-4 text-[var(--admin-accent-text)]" />
            </div>
            <div className="mt-2 text-2xl font-bold text-[var(--admin-accent-text)]">
              {trend?.weeklyConversionRate != null ? `${trend.weeklyConversionRate}%` : "—"}
            </div>
          </div>

          <div className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-4">
            <div className="flex items-center justify-between text-[var(--admin-text-muted)]">
              <span className="text-xs font-medium">{t("reports.slaCompliance")}</span>
              <ShieldCheck className="h-4 w-4 text-[var(--admin-warning-text)]" />
            </div>
            <div className="mt-2 text-2xl font-bold text-[var(--admin-warning-text)]">
              {trend?.weeklySlaRate != null ? `${trend.weeklySlaRate}%` : "—"}
            </div>
          </div>
        </div>

        {/* 5단계 전환 퍼널 차트 */}
        <FunnelChart
          data={reportsData?.funnel || []}
          loading={reportsQuery.isLoading}
        />

        {/* 상담원별 실적 순위 테이블 */}
        <AgentPerformanceTable
          data={reportsData?.agentPerformance || []}
          loading={reportsQuery.isLoading}
        />

        {/* M25: 고객 진입 경로별 (entry) 성과 분석 */}
        <div className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-4">
          <h3 className="text-xs font-bold text-[var(--admin-text-main)] mb-2">고객 진입 경로별 성과 (entry channel)</h3>
          {totalSources === 0 ? (
            <div className="py-4 text-center text-[var(--admin-text-muted)] text-xs">유입 경로 데이터가 없습니다.</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-center text-xs">
              <div className="p-2 bg-[var(--admin-card)] rounded-lg border border-[var(--admin-card-border)]"><span className="text-[var(--admin-text-muted)]">직접 방문</span><div className="text-base font-bold text-[var(--admin-accent-text)] mt-0.5">{Math.round(((sources?.direct ?? 0) / totalSources) * 100)}%</div></div>
              <div className="p-2 bg-[var(--admin-card)] rounded-lg border border-[var(--admin-card-border)]"><span className="text-[var(--admin-text-muted)]">마케팅</span><div className="text-base font-bold text-[var(--admin-success)] mt-0.5">{Math.round(((sources?.utm ?? 0) / totalSources) * 100)}%</div></div>
              <div className="p-2 bg-[var(--admin-card)] rounded-lg border border-[var(--admin-card-border)]"><span className="text-[var(--admin-text-muted)]">파트너 추천</span><div className="text-base font-bold text-[var(--admin-warning-text)] mt-0.5">{Math.round(((sources?.referral ?? 0) / totalSources) * 100)}%</div></div>
              <div className="p-2 bg-[var(--admin-card)] rounded-lg border border-[var(--admin-card-border)]"><span className="text-[var(--admin-text-muted)]">공유 유입</span><div className="text-base font-bold text-[var(--admin-accent-text)] mt-0.5">{Math.round(((sources?.share ?? 0) / totalSources) * 100)}%</div></div>
            </div>
          )}
        </div>

        {/* 주간 방문 및 설치 예약 캘린더 */}
        <AppointmentCalendar viewerRole={me.data?.role} />

        {/* 맞춤 견적서 시뮬레이터 & 편집기 */}
        <EstimateEditor consultationId="reports-estimate-preview" previewOnly />
        </>
        )}
      </div>
    </AdminShell>
  );
}

export default function AdminReports() {
  return (
    <AdminProtected minRole="manager">
      <ReportsContent />
    </AdminProtected>
  );
}
