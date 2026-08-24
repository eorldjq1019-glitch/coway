import { AlertTriangle, ArrowRight, DollarSign, PhoneCall, Trophy, Users, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import "./AdminDashboardSlaKpi.css";

interface Props {
  requests: any[];
  partnerLeads: any[];
  onNavigateCustomers: () => void;
  onNavigatePartners: () => void;
}

export function AdminDashboardSlaKpi({ requests, partnerLeads, onNavigateCustomers, onNavigatePartners }: Props) {
  const now = Date.now();
  const THIRTY_MINUTES_MS = 30 * 60 * 1000;

  // 30분 이상 방치된 미배정/접수 대기 상담
  const delayedLeads = requests.filter((r) => {
    const isPending = r.leadStage === "lead_received" || !r.assigneeId;
    const createdAtMs = new Date(r.createdAt).getTime();
    return isPending && (now - createdAtMs > THIRTY_MINUTES_MS);
  });

  // 당월 확정 월 렌탈료(MRR)
  const wonRequests = requests.filter((r) => r.leadStage === "won");
  const totalMonthlyRental = wonRequests.reduce((sum, r) => {
    const price = Number(r.planJson?.monthlyTotal) || 0;
    return sum + price;
  }, 0);

  // 실시간 진행 중인 상담
  const activeConsultations = requests.filter((r) => r.leadStage === "consulting" || r.leadStage === "installation_review");

  // 파트너스 신규 지원자 (미승인 상태)
  const pendingPartners = partnerLeads.filter((p) => p.status === "applied" || p.status === "pending" || !p.status);

  // 전환율
  const conversionRate = requests.length > 0 ? Math.round((wonRequests.length / requests.length) * 100) : 0;

  return (
    <div>
      {/* 🚨 1. 골든타임 30분 긴급 경보 배너 */}
      {delayedLeads.length > 0 && (
        <div className="admin-sla-banner">
          <div className="admin-sla-left">
            <span className="admin-sla-badge">EMERGENCY SLA</span>
            <AlertTriangle size={22} color="#dc2626" />
            <div className="admin-sla-text">
              <strong>골든타임(30분) 초과 미처리 상담이 {delayedLeads.length}건 발생했습니다!</strong>
              <small>고객 이탈을 방지하기 위해 지금 즉시 상담원을 배정하고 유선 통화를 진행하세요.</small>
            </div>
          </div>
          <Button size="sm" variant="destructive" onClick={onNavigateCustomers}>
            지금 즉시 배정하기 <ArrowRight size={14} className="ml-1" />
          </Button>
        </div>
      )}

      {/* 💰 2. 지점 4대 핵심 매출 & 운영 KPI */}
      <div className="admin-kpi-grid-4">
        <div className="admin-kpi-card" onClick={onNavigateCustomers} style={{ cursor: "pointer" }}>
          <div className="admin-kpi-info">
            <span>당월 확정 월 렌탈 매출액</span>
            <strong>{totalMonthlyRental.toLocaleString("ko-KR")}원</strong>
            <small>누적 계약 {wonRequests.length}건 기준</small>
          </div>
          <div style={{ width: "44px", height: "44px", borderRadius: "10px", background: "#ecfdf5", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <DollarSign size={24} color="#059669" />
          </div>
        </div>

        <div className="admin-kpi-card" onClick={onNavigateCustomers} style={{ cursor: "pointer" }}>
          <div className="admin-kpi-info">
            <span>계약 체결 완료 (전환율)</span>
            <strong>{wonRequests.length}건 <span style={{ fontSize: "15px", color: "#6b7280", fontWeight: 600 }}>({conversionRate}%)</span></strong>
            <small style={{ color: "#2563eb" }}>총 접수 {requests.length}건 중</small>
          </div>
          <div style={{ width: "44px", height: "44px", borderRadius: "10px", background: "#eff6ff", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Trophy size={24} color="#2563eb" />
          </div>
        </div>

        <div className="admin-kpi-card" onClick={onNavigateCustomers} style={{ cursor: "pointer" }}>
          <div className="admin-kpi-info">
            <span>실시간 상담 진행 중</span>
            <strong>{activeConsultations.length}건</strong>
            <small style={{ color: "#d97706" }}>상담·설치 심사 가동 중</small>
          </div>
          <div style={{ width: "44px", height: "44px", borderRadius: "10px", background: "#fffbeb", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <PhoneCall size={24} color="#d97706" />
          </div>
        </div>

        <div className="admin-kpi-card" onClick={onNavigatePartners} style={{ cursor: "pointer" }}>
          <div className="admin-kpi-info">
            <span>파트너스 신규 지원 대기</span>
            <strong>{pendingPartners.length}명</strong>
            <small style={{ color: "#7c3aed" }}>총 파트너스 {partnerLeads.length}명</small>
          </div>
          <div style={{ width: "44px", height: "44px", borderRadius: "10px", background: "#f5f3ff", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <UserPlus size={24} color="#7c3aed" />
          </div>
        </div>
      </div>
    </div>
  );
}
