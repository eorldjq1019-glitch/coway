import { trpc } from "@/lib/trpc";
import { Users, PhoneCall, Award, Clock } from "lucide-react";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { usePollInterval, ADMIN_POLL_INTERVALS } from "@/lib/adminPolling";
import "./AdminAgentRadarBoard.css";

interface Props {
  branchId?: string;
}

const statusLabels: Record<string, { label: string; class: string }> = {
  on_duty: { label: "근무 중", class: "on_duty" },
  break: { label: "휴식 중", class: "break" },
  meeting: { label: "회의/상담", class: "meeting" },
  off_duty: { label: "퇴근", class: "off_duty" },
};

export function AdminAgentRadarBoard({ branchId: propBranchId }: Props) {
  const meQuery = trpc.admin.me.useQuery(undefined, { retry: false });
  const branchId = propBranchId || meQuery.data?.branchId;

  const agentsQuery = trpc.attendance.listAgentsWithStatus.useQuery(
    branchId ? { branchId } : undefined,
    {
      enabled: meQuery.isSuccess,
      retry: false,
      refetchInterval: usePollInterval(ADMIN_POLL_INTERVALS.RADAR_BOARD),
      refetchIntervalInBackground: false,
    }
  );

  // 응답이 배열이 아닐 때(에러 페이로드·빈 객체) 대시보드가 죽지 않도록 방어한다.
  const agents = Array.isArray(agentsQuery.data) ? agentsQuery.data : [];
  const onDutyCount = agents.filter((a) => a.workStatus === "on_duty").length;
  const totalCallsToday = agents.reduce((sum, a) => sum + (a.todayCallCount ?? 0), 0);

  return (
    <section className="admin-radar-container">
      <div className="admin-radar-head">
        <div className="admin-radar-title">
          <Users size={16} color="var(--admin-accent-text)" />
          <span>지점 상담원 실시간 관제 레이더</span>
        </div>
        <div className="admin-radar-metrics">
          <span>출근: <strong className="admin-radar-metric-pill">{onDutyCount} / {agents.length}명</strong></span>
          <span>당일 누적 콜: <strong className="admin-radar-metric-pill">{totalCallsToday}건</strong></span>
        </div>
      </div>

      <div className="admin-radar-grid">
        {agents.map((agent) => {
          const st = statusLabels[agent.workStatus || "off_duty"] ?? statusLabels.off_duty;
          const callCount = agent.todayCallCount ?? 0;
          const targetPercent = Math.min(100, Math.round((callCount / 10) * 100));

          return (
            <div key={agent.openId} className="admin-radar-card">
              <div className="admin-radar-card-top">
                <span className="admin-radar-agent-name">{agent.name || agent.openId.slice(0, 8)}</span>
                <span className={`admin-radar-status-badge ${st.class}`}>{st.label}</span>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "var(--admin-text-main)" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                  <PhoneCall size={11} color="var(--admin-accent-text)" /> 당일 콜: <strong>{callCount} / 10</strong>
                </span>
                {callCount >= 10 && (
                  <span style={{ color: "var(--admin-warning-text)", fontWeight: 700, display: "flex", alignItems: "center", gap: "2px" }}>
                    <Award size={12} /> 달성
                  </span>
                )}
              </div>

              <div className="admin-radar-progress-wrap">
                <div className="admin-radar-progress-bar" style={{ width: `${targetPercent}%` }} />
              </div>

              <div style={{ fontSize: "10px", color: "var(--admin-text-muted)", display: "flex", justifyContent: "space-between" }}>
                <span>이번 달 계약 렌탈료: {(agent.monthlyRevenueWon ?? 0).toLocaleString()}원</span>
                <span>{agent.lastCheckInTime ? `출근: ${agent.lastCheckInTime}` : "출근 기록 없음"}</span>
              </div>
            </div>
          );
        })}

        {!agents.length && (
          <div style={{ gridColumn: "1 / -1", textAlign: "center", padding: "20px", color: "var(--admin-text-muted)", fontSize: "12px" }}>
            {agentsQuery.isError ? ADMIN_STATE_TEXT.loadFailDesc : "해당 지점에 등록된 상담원 활동 기록이 없습니다."}
          </div>
        )}
      </div>
    </section>
  );
}
