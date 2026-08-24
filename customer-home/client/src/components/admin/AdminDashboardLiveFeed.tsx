import { ArrowRight, Clock, UserCheck, ShieldAlert, Activity, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import "./AdminDashboardLiveFeed.css";

interface Props {
  requests: any[];
  users: any[];
  onNavigateCustomers: () => void;
}

const STAGE_NAMES: Record<string, { label: string; cls: string }> = {
  lead_received: { label: "접수 대기", cls: "stage-received" },
  consulting: { label: "상담 진행 중", cls: "stage-consulting" },
  installation_review: { label: "설치 심사", cls: "stage-review" },
  won: { label: "계약 완료", cls: "stage-won" },
  lost: { label: "상담 종료", cls: "stage-lost" },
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
  const activeAgents = users.filter((u) => u.role === "agent" || u.role === "manager");

  const agentStats = activeAgents.map((agent) => {
    const assigned = requests.filter((r) => r.assigneeId === agent.openId || r.assigneeName === agent.name);
    const inProgress = assigned.filter((r) => r.leadStage === "consulting" || r.leadStage === "installation_review").length;
    const completed = assigned.filter((r) => r.leadStage === "won").length;
    return {
      id: agent.openId || agent.id,
      name: agent.name || agent.email?.split("@")[0] || "상담원",
      role: agent.role === "manager" ? "지점장/팀장" : "상담원",
      inProgress,
      completed,
    };
  });

  const latestRequests = [...requests]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);

  return (
    <div className="admin-live-grid-2">
      {/* 1. 최근 인입 실시간 상담 피드 */}
      <div className="admin-live-card">
        <div className="admin-live-head">
          <h3 style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <Activity size={16} color="#a25530" /> 최근 접수 상담 타임라인
          </h3>
          <Button variant="ghost" size="sm" onClick={onNavigateCustomers}>
            전체 보기 <ArrowRight size={13} className="ml-1" />
          </Button>
        </div>
        <div className="admin-feed-list">
          {latestRequests.map((req) => {
            const stage = STAGE_NAMES[req.leadStage] || { label: req.leadStage, cls: "stage-received" };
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
                  <span className={`admin-stage-pill ${stage.cls}`}>{stage.label}</span>
                  {!req.assigneeId && (
                    <Button size="sm" variant="outline" style={{ height: "26px", fontSize: "11px", borderColor: "#a25530", color: "#a25530" }} onClick={onNavigateCustomers}>
                      배정
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
          {!latestRequests.length && (
            <div style={{ textAlign: "center", padding: "30px", color: "#8c796d", fontSize: "12px" }}>
              최근 접수된 상담 내역이 없습니다.
            </div>
          )}
        </div>
      </div>

      {/* 2. 지점 상담원별 가동 현황 */}
      <div className="admin-live-card">
        <div className="admin-live-head">
          <h3 style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <Users size={16} color="#2563eb" /> 상담원별 실시간 가동 현황
          </h3>
          <span style={{ fontSize: "12px", color: "#6b7280" }}>총 {activeAgents.length}명 활동 중</span>
        </div>
        <div className="admin-feed-list">
          {agentStats.map((agent) => (
            <div className="admin-feed-item" key={agent.id}>
              <div className="admin-feed-left">
                <strong>{agent.name} <span style={{ fontSize: "11px", fontWeight: 500, color: "#6b7280" }}>({agent.role})</span></strong>
                <span>누적 계약 완료: <b style={{ color: "#059669" }}>{agent.completed}건</b></span>
              </div>
              <div>
                <span style={{ fontSize: "12px", fontWeight: 700, color: agent.inProgress > 5 ? "#dc2626" : "#2563eb", background: "#f3f4f6", padding: "4px 10px", borderRadius: "12px" }}>
                  진행 중 {agent.inProgress}건
                </span>
              </div>
            </div>
          ))}
          {!agentStats.length && (
            <div style={{ textAlign: "center", padding: "30px", color: "#8c796d", fontSize: "12px" }}>
              활동 중인 상담원이 없습니다.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
