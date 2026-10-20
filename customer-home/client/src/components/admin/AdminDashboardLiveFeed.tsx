import { ArrowRight, Clock, UserCheck, ShieldAlert, Activity, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { STAGE_LABELS } from "./AdminCustomerTable";
import { isWon } from "@shared/leadOutcome";
import "./AdminDashboardLiveFeed.css";

interface Props {
  requests: any[];
  users: any[];
  onNavigateCustomers: () => void;
}

const STAGE_CLS_MAP: Record<string, string> = {
  lead_received: "stage-received",
  new: "stage-received",
  consulting: "stage-consulting",
  installation_review: "stage-review",
  won: "stage-won",
  lost: "stage-lost",
};

const WORK_STATUS_MAP: Record<string, { label: string; dotCls: string }> = {
  on_duty: { label: "출근 (상담 가용)", dotCls: "status-on_duty" },
  break: { label: "자리비움 / 식사", dotCls: "status-break" },
  meeting: { label: "외근 / 실측", dotCls: "status-meeting" },
  off_duty: { label: "퇴근", dotCls: "status-off_duty" },
};

function formatTimeAgo(isoString: string) {
  const diff = Date.now() - new Date(isoString).getTime();
  const minutes = Math.floor(diff / (1000 * 60));
  if (minutes < 1) return "방금 전";
  if (minutes < 60) return `${minutes}분 전`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}시간 전`;
  return `${Math.floor(hours / 24)}일 전`;
}

export function AdminDashboardLiveFeed({ requests, users, onNavigateCustomers }: Props) {
  // 서버 응답이 배열이 아닐 때(빈 응답·에러 페이로드) 대시보드 전체가 죽지 않도록 방어한다.
  const userList = Array.isArray(users) ? users : [];
  const requestList = Array.isArray(requests) ? requests : [];
  const agents = userList.filter((u) => u.role === "agent" || u.role === "manager" || u.role === "branch_manager");
  // 실제 출근 중인 상담원만 집계
  const onDutyCount = agents.filter((u) => (u.workStatus || "off_duty") === "on_duty").length;

  const agentStats = agents.map((agent) => {
    const assigned = requestList.filter((r) => r.assigneeId === agent.openId || r.assigneeName === agent.name);
    const inProgress = assigned.filter((r) => r.leadStage === "consulting" || r.leadStage === "installation_review").length;
    const completed = assigned.filter(isWon).length;
    const statusInfo = WORK_STATUS_MAP[agent.workStatus || "off_duty"] || WORK_STATUS_MAP.off_duty;

    return {
      id: agent.openId || agent.id,
      name: agent.name || agent.email?.split("@")[0] || "상담원",
      role: agent.role === "branch_manager" ? "지점장" : agent.role === "manager" ? "팀장" : "상담원",
      workStatus: agent.workStatus || "off_duty",
      statusInfo,
      inProgress,
      completed,
    };
  });

  const latestRequests = [...requests]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);

  return (
    <div className="admin-live-grid-2">
      {/* 1. 최근 접수 상담 타임라인 */}
      <div className="admin-live-card">
        <div className="admin-live-head">
          <h3 style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <Activity size={16} color="var(--admin-accent-text)" /> 최근 접수 상담 타임라인
          </h3>
          <Button variant="ghost" size="sm" onClick={onNavigateCustomers}>
            전체 보기 <ArrowRight size={13} className="ml-1" />
          </Button>
        </div>
        <div className="admin-feed-list">
          {latestRequests.map((req) => {
            const stageLabel = STAGE_LABELS[req.leadStage]?.label || req.leadStage;
            const stageCls = STAGE_CLS_MAP[req.leadStage] || "stage-received";
            return (
              <div className="admin-feed-item" key={req.id}>
                <div className="admin-feed-left">
                  <strong>
                    {req.name?.slice(0, 1) + "*" + req.name?.slice(2) || "고객"} ({req.phone?.slice(0, 3)}-****-{req.phone?.slice(-4) || "0000"})
                  </strong>
                  <span>
                    {req.planJson?.productName || "코웨이 렌탈 상담"} · <Clock size={11} style={{ display: "inline" }} /> {formatTimeAgo(req.createdAt)}
                  </span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span className={`admin-stage-pill ${stageCls}`}>{stageLabel}</span>
                  {!req.assigneeId && (
                    <Button size="sm" variant="outline" style={{ height: "26px", fontSize: "11px", borderColor: "var(--admin-accent-text)", color: "var(--admin-accent-text)" }} onClick={onNavigateCustomers}>
                      배정
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
          {!latestRequests.length && (
            <div style={{ textAlign: "center", padding: "30px", color: "var(--admin-text-muted, #5b6b60)", fontSize: "12px" }}>
              최근 접수된 상담 내역이 없습니다.
            </div>
          )}
        </div>
      </div>

      {/* 2. 상담원별 실시간 가동 현황 */}
      <div className="admin-live-card">
        <div className="admin-live-head">
          <h3 style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <Users size={16} color="var(--admin-info-text, #1e40af)" /> 실시간 출근 & 상담 가동 현황
          </h3>
          <span style={{ fontSize: "12px", color: "var(--admin-accent-text)", fontWeight: 700 }}>
            실출근 {onDutyCount}명 / 총 {agents.length}명
          </span>
        </div>
        <div className="admin-feed-list">
          {agentStats.map((agent) => (
            <div className="admin-feed-item" key={agent.id}>
              <div className="admin-feed-left">
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: agent.workStatus === "on_duty" ? "var(--admin-accent)" : agent.workStatus === "break" ? "var(--admin-warning)" : "var(--admin-text-muted)" }} />
                  <strong>{agent.name} <span style={{ fontSize: "11px", fontWeight: 500, color: "var(--admin-text-muted)" }}>({agent.role})</span></strong>
                  <span style={{ fontSize: "10px", color: "var(--admin-text-muted, #5b6b60)" }}>{agent.statusInfo.label}</span>
                </div>
                <span>누적 완료: <b style={{ color: "var(--admin-accent-text)" }}>{agent.completed}건</b></span>
              </div>
              <div>
                <span style={{ fontSize: "12px", fontWeight: 700, color: agent.inProgress > 5 ? "var(--admin-danger)" : "var(--admin-info-text, #1e40af)", background: "var(--admin-bg)", padding: "4px 10px", borderRadius: "12px" }}>
                  진행 중 {agent.inProgress}건
                </span>
              </div>
            </div>
          ))}
          {!agentStats.length && (
            <div style={{ textAlign: "center", padding: "30px", color: "var(--admin-text-muted, #5b6b60)", fontSize: "12px" }}>
              등록된 상담원이 없습니다.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
