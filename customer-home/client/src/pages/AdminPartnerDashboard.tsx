import React from "react";
import { useLocation } from "wouter";
import { RefreshCw, UserPlus, Clock, FileCheck2, Users } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { adminPath } from "@/lib/adminPath";
import AdminShell from "./AdminShell";
import { MetricCard } from "@/components/admin/MetricCard";
import { Button } from "@/components/ui/button";
import { ExperienceState } from "@/components/ExperienceState";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import {
  FunnelCard,
  SourcesCard,
  WaitingList,
  waitedLabel,
} from "@/components/admin/partner-dashboard/DashboardSections";
import { SiteCheckCard, WeekdayCard } from "@/components/admin/partner-dashboard/DashboardSideCards";
import { PARTNER_DASHBOARD_TEXT as T } from "@/components/admin/partner-dashboard/partnerDashboardTexts";
import "./AdminPartnerDashboard.css";

const fmtNum = (n: number) => new Intl.NumberFormat("ko-KR").format(n);

export default function AdminPartnerDashboard() {
  const [, setLocation] = useLocation();
  const q = trpc.partnerAdmin.dashboardSummary.useQuery(undefined, { refetchInterval: 60_000 });

  if (q.isLoading) {
    return (
      <AdminShell eyebrow={T.eyebrow} title={T.title}>
        <ExperienceState kind="loading" title={T.loadingTitle} description={T.loadingDesc} />
      </AdminShell>
    );
  }

  if (q.isError || !q.data) {
    return (
      <AdminShell eyebrow={T.eyebrow} title={T.title}>
        <ExperienceState
          kind="error"
          title={ADMIN_STATE_TEXT.loadFailTitle}
          description={ADMIN_STATE_TEXT.loadFailDesc}
          actionLabel={ADMIN_STATE_TEXT.retry}
          onAction={() => q.refetch()}
        />
      </AdminShell>
    );
  }

  const d = q.data;
  const oldestText = d.notContacted === 0 ? T.kpiAllContacted : T.kpiOldestWaiting(waitedLabel(d.oldestWaitingAt));

  return (
    <AdminShell eyebrow={T.eyebrow} title={T.title}>
      <div className="pdash-head">
        <span className="pdash-sub">{T.subTitle}</span>
        <Button variant="outline" size="sm" onClick={() => q.refetch()}>
          <RefreshCw className={`h-4 w-4 mr-1${q.isFetching ? " animate-spin" : ""}`} />
          {T.refresh}
        </Button>
      </div>
      {d.truncated ? <div className="pdash-notice">{T.truncatedNotice}</div> : null}
      <div className="pdash-kpis">
        <MetricCard
          title={T.kpiTodayTitle}
          value={fmtNum(d.todayNew)}
          unit={T.kpiTodayUnit}
          subtitle={T.kpiTodaySub(fmtNum(d.weekNew))}
          icon={UserPlus}
        />
        <MetricCard
          title={T.kpiNotContactedTitle}
          value={fmtNum(d.notContacted)}
          unit={T.kpiNotContactedUnit}
          subtitle={oldestText}
          icon={Clock}
          isAlert={d.notContacted > 0}
        />
        <MetricCard
          title={T.kpiDocsApprovalTitle}
          value={fmtNum(d.docsPending + d.approvalPending)}
          unit={T.kpiDocsApprovalUnit}
          subtitle={T.kpiDocsApprovalSub(fmtNum(d.docsPending), fmtNum(d.approvalPending))}
          icon={FileCheck2}
          onClick={() => setLocation(adminPath("/partner-leads"))}
        />
        <MetricCard
          title={T.kpiActiveTitle}
          value={fmtNum(d.activeApplicants)}
          unit={T.kpiActiveUnit}
          subtitle={T.kpiActiveSub(fmtNum(d.approvedThisMonth))}
          icon={Users}
        />
      </div>
      <div className="pdash-grid">
        <WaitingList items={d.waiting} onSelect={setLocation} />
        <FunnelCard funnel={d.funnel30} />
        <SourcesCard sources={d.sources30} total={d.sourcesTotal} />
        <WeekdayCard thisWeek={d.weekday.thisWeek} lastWeek={d.weekday.lastWeek} />
        <SiteCheckCard
          contentUpdatedAt={d.contentUpdatedAt}
          activeCampaigns={d.activeCampaigns}
          complianceOpen={d.complianceOpen}
        />
      </div>
    </AdminShell>
  );
}
