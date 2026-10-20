import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { AdminProtected } from "./AdminAuth";
import AdminShell from "./AdminShell";
import { MetricCard } from "@/components/admin/MetricCard";
import { AdminDashboardLiveFeed } from "@/components/admin/AdminDashboardLiveFeed";
import { AdminAgentRadarBoard } from "@/components/admin/AdminAgentRadarBoard";
import { AdminManualLeadModal } from "@/components/admin/AdminManualLeadModal";
import { AdminHandoverNotes } from "@/components/admin/AdminHandoverNotes";
import { useLeadInbox } from "@/hooks/useLeadInbox";
import { useAdminDashboardRefresh } from "./adminDashboardRefresh";
import { useNewLeadAlert } from "@/hooks/useNewLeadAlert";
import { NewLeadToast } from "@/components/admin/NewLeadToast";
import {
  Users, PhoneCall, AlertTriangle, UserCheck, CheckCircle2,
  UserPlus, Layers, CalendarClock, Clock, RefreshCw, ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ExperienceState } from "@/components/ExperienceState";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { adminPath } from "@/lib/adminPath";
import { usePollInterval, ADMIN_POLL_INTERVALS } from "@/lib/adminPolling";
import { ROLE_RANK } from "@shared/roles";
import "./AdminDashboard.css";

function DashboardContent() {
  const { t } = useI18n();
  const [autoPolling, setAutoPolling] = useState(() => {
    if (typeof window === "undefined") return true;
    try {
      const saved = window.localStorage.getItem("adminDashboardAutoPolling");
      return saved !== null ? saved === "true" : true;
    } catch {
      return true;
    }
  });
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [activeNewLead, setActiveNewLead] = useState<any | null>(null);

  const metricsQuery = trpc.adminOpsMetrics.getLiveMetrics.useQuery(undefined, {
    refetchInterval: usePollInterval(ADMIN_POLL_INTERVALS.DASHBOARD_METRICS, { enabled: autoPolling, userEnabled: autoPolling }),
    refetchIntervalInBackground: false,
  });
  const requestsQuery = trpc.adminOps.consultationRequests.useQuery(undefined, {
    retry: false, refetchInterval: false, refetchIntervalInBackground: false,
  });
  useAdminDashboardRefresh(requestsQuery.refetch);
  const usersQuery = trpc.admin.listAssignees.useQuery(undefined, {
    retry: false, refetchInterval: usePollInterval(ADMIN_POLL_INTERVALS.DASHBOARD_USERS), refetchIntervalInBackground: false,
  });
  const meQuery = trpc.admin.me.useQuery();

  const metrics = metricsQuery.data;
  const requests = Array.isArray(requestsQuery.data) ? requestsQuery.data : [];
  const users = Array.isArray(usersQuery.data) ? usersQuery.data : [];
  const userRole = meQuery.data?.role ?? "agent";
  const isManagerOrAbove = Boolean(meQuery.data?.role && (ROLE_RANK[userRole] ?? 0) >= (ROLE_RANK.manager ?? 2));

  const { triggerAlert } = useNewLeadAlert();
  useLeadInbox({
    onNewLeads: (newLeads) => {
      if (newLeads.length > 0) {
        setActiveNewLead(newLeads[0]);
        newLeads.forEach((lead) => triggerAlert(lead));
        metricsQuery.refetch();
        requestsQuery.refetch();
      }
    },
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === "n" || e.key === "N" || e.key === "ㅜ")) {
        e.preventDefault();
        setManualModalOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const cards = [
    { key: "newLeads", title: t("dashboard.metrics.newLeads"), value: metrics?.todayNewLeads ?? 0, icon: Users, subtitle: t("dashboard.metrics.todayBasis") },
    { key: "inProgress", title: t("dashboard.metrics.inProgress"), value: metrics?.inProgress ?? 0, icon: PhoneCall, subtitle: t("dashboard.metrics.activeHandling") },
    { key: "goldenTime", title: t("dashboard.metrics.goldenTime"), value: metrics?.goldenTimeViolations ?? 0, icon: AlertTriangle, isAlert: (metrics?.goldenTimeViolations ?? 0) > 0, subtitle: t("dashboard.metrics.urgentSla"), tooltip: "30분 이상 미응대 방치 상담" },
    { key: "onDuty", title: t("dashboard.metrics.onDuty"), value: metrics?.onDutyAgents ?? 0, icon: UserCheck, subtitle: t("dashboard.metrics.activeAgents") },
    { key: "completionRate", title: t("dashboard.metrics.completionRate"), value: metrics?.completionRate != null ? metrics.completionRate : "—", unit: metrics?.completionRate != null ? "%" : undefined, icon: CheckCircle2, subtitle: t("dashboard.metrics.wonRatio") },
    { key: "assigned", title: t("dashboard.metrics.assigned"), value: metrics?.todayAssigned ?? 0, icon: UserPlus, subtitle: t("dashboard.metrics.autoAssignedToday") },
    { key: "totalToday", title: t("dashboard.metrics.totalToday"), value: metrics?.totalToday ?? 0, icon: Layers, subtitle: t("dashboard.metrics.inboundTotal") },
    { key: "callbackDue", title: t("dashboard.metrics.callbackDue"), value: metrics?.callbackDueToday ?? 0, icon: CalendarClock, isWarning: (metrics?.callbackDueToday ?? 0) > 0, subtitle: t("dashboard.metrics.reservationCount") },
    { key: "avgResponse", title: t("dashboard.metrics.avgResponse"), value: metrics?.avgResponseTimeMinutes != null ? metrics.avgResponseTimeMinutes : "—", unit: metrics?.avgResponseTimeMinutes != null ? "분" : undefined, icon: Clock, subtitle: t("dashboard.metrics.speedKpi") },
  ];

  return (
    <AdminShell eyebrow="CONTROL TOWER" title="지점 총괄 관제 대시보드">
      <AdminManualLeadModal open={manualModalOpen} onClose={() => setManualModalOpen(false)} />
      {activeNewLead && (
        <div style={{ marginBottom: "12px" }}>
          <NewLeadToast customerName={activeNewLead.name} channel={activeNewLead.channel} consultationId={activeNewLead.id} onOpen={() => { setActiveNewLead(null); window.location.href = adminPath("/inbox"); }} />
        </div>
      )}
      <div className="admin-dashboard-shell">
        <header className="admin-dashboard-header">
          <div>
            <h1>지점 실시간 총괄 관제탑</h1>
            <p>골든타임 이탈 방지, 실시간 상담 파이프라인, 당월 렌탈 매출을 한곳에서 관제합니다.</p>
          </div>
          <div className="admin-dashboard-actions">
            <Button size="sm" style={{ background: "var(--admin-accent)", color: "var(--admin-on-accent)", fontWeight: 700 }} onClick={() => setManualModalOpen(true)}>
              + 신규 고객 등록
            </Button>
            <div className="flex items-center gap-2 rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-2.5 py-1 text-xs text-[var(--admin-text-main)]">
              <span className="text-[11px] text-[var(--admin-text-muted)]">2분 자동 폴링</span>
              <button
                onClick={() => setAutoPolling((prev) => {
                  const next = !prev;
                  try { window.localStorage.setItem("adminDashboardAutoPolling", String(next)); } catch {}
                  return next;
                })}
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${autoPolling ? "bg-[var(--admin-accent-glow)] text-[var(--admin-accent-text)]" : "bg-[var(--admin-bg)] text-[var(--admin-text-muted)]"}`}
              >
                {autoPolling ? "ON" : "OFF"}
              </button>
            </div>
            <Button variant="outline" size="sm" onClick={() => { metricsQuery.refetch(); requestsQuery.refetch(); }}>
              <RefreshCw size={14} className={`mr-1 ${metricsQuery.isFetching ? "animate-spin" : ""}`} /> 새로고침
            </Button>
            <Button variant="outline" size="sm" onClick={() => (window.location.href = adminPath("/inbox"))}>
              <PhoneCall size={14} className="mr-1" /> 상담원 인박스
            </Button>
            {userRole === "president" && (
              <Button size="sm" style={{ background: "var(--admin-accent)", color: "var(--admin-on-accent)" }} onClick={() => (window.location.href = adminPath("/approvals"))}>
                <ShieldCheck size={14} className="mr-1" /> 승인 센터
              </Button>
            )}
          </div>
        </header>

        {(metricsQuery.isError || requestsQuery.isError) && (
          <div style={{ marginBottom: "16px" }}>
            <ExperienceState
              kind="error"
              title={ADMIN_STATE_TEXT.loadFailTitle}
              description={ADMIN_STATE_TEXT.loadFailDesc}
              actionLabel={ADMIN_STATE_TEXT.retry}
              onAction={() => { metricsQuery.refetch(); requestsQuery.refetch(); }}
            />
          </div>
        )}

        {/* 9개 실데이터 메트릭 그리드 */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-3">
          {cards.map((c) => (
            <MetricCard
              key={c.key}
              title={c.title}
              value={c.value}
              unit={c.unit}
              icon={c.icon}
              subtitle={c.subtitle}
              tooltip={c.tooltip}
              isAlert={c.isAlert}
              isWarning={c.isWarning}
              loading={metricsQuery.isLoading}
              onClick={() => (window.location.href = adminPath("/inbox"))}
            />
          ))}
        </div>

        {/* 지점 상담원 실시간 관제 레이더 */}
        <div className="mt-6">
          <AdminAgentRadarBoard />
        </div>

        {/* 최근 실시간 인입 피드 */}
        <div className="mt-6">
          <AdminDashboardLiveFeed requests={requests} users={users} onNavigateCustomers={() => (window.location.href = adminPath("/customers"))} />
        </div>

        {/* 지점 교대 인계·비상 공지 */}
        {isManagerOrAbove && (
          <div className="mt-6">
            <AdminHandoverNotes />
          </div>
        )}
      </div>
    </AdminShell>
  );
}

export default function AdminDashboard() {
  return (
    <AdminProtected>
      <DashboardContent />
    </AdminProtected>
  );
}
