import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { AdminProtected } from "./AdminAuth";
import AdminShell from "./AdminShell";
import { AdminDashboardSlaKpi } from "@/components/admin/AdminDashboardSlaKpi";
import { AdminDashboardLiveFeed } from "@/components/admin/AdminDashboardLiveFeed";
import { AdminAgentRadarBoard } from "@/components/admin/AdminAgentRadarBoard";
import { AgentGoalTracker } from "@/components/admin/AgentGoalTracker";
import { AdminManualLeadModal } from "@/components/admin/AdminManualLeadModal";
import { AdminHappyCallQueueWidget } from "@/demo/AdminHappyCallQueueWidget";
import { useLeadInbox } from "@/hooks/useLeadInbox";
import { useNewLeadAlert } from "@/hooks/useNewLeadAlert";
import { NewLeadToast } from "@/components/admin/NewLeadToast";
import { PhoneCall, UserCheck, ShieldCheck, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import "./AdminDashboard.css";

function DashboardContent() {
  const requestsQuery = trpc.adminOps.consultationRequests.useQuery(undefined, { retry: false, refetchInterval: 15000 });
  const partnerLeadsQuery = trpc.partnerAdmin.leads.useQuery(undefined, { retry: false, refetchInterval: 15000 });
  const usersQuery = trpc.admin.listAssignees.useQuery(undefined, { retry: false, refetchInterval: 15000 });
  const meQuery = trpc.admin.me.useQuery();

  const requests = requestsQuery.data ?? [];
  const partnerLeads = partnerLeadsQuery.data ?? [];
  const users = usersQuery.data ?? [];
  const userRole = meQuery.data?.role ?? "agent";

  const navigateCustomers = () => {
    window.location.href = "/admin/customers";
  };

  const navigatePartners = () => {
    window.location.href = "/admin/partner-leads";
  };

  const refetchAll = () => {
    requestsQuery.refetch();
    partnerLeadsQuery.refetch();
    usersQuery.refetch();
  };

  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [activeNewLead, setActiveNewLead] = useState<any | null>(null);
  const { triggerAlert } = useNewLeadAlert();

  useLeadInbox({
    onNewLeads: (newLeads) => {
      if (newLeads.length > 0) {
        setActiveNewLead(newLeads[0]);
        newLeads.forEach((lead) => triggerAlert(lead));
        refetchAll();
      }
    },
  });

  // Alt + N 단축키 지원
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

  return (
    <AdminShell eyebrow="CONTROL TOWER" title="지점 총괄 관제 대시보드">
      <AdminManualLeadModal open={manualModalOpen} onClose={() => setManualModalOpen(false)} />
      {activeNewLead && (
        <div style={{ marginBottom: "12px" }}>
          <NewLeadToast
            customerName={activeNewLead.name}
            channel={activeNewLead.channel}
            consultationId={activeNewLead.id}
            onOpen={() => {
              setActiveNewLead(null);
              navigateCustomers();
            }}
          />
        </div>
      )}
      <div className="admin-dashboard-shell">
        <header className="admin-dashboard-header">
          <div>
            <div className="admin-section-label">LIVE OPERATIONS & SLA CONTROL</div>
            <h1>지점 실시간 총괄 관제탑</h1>
            <p>골든타임 이탈 방지, 실시간 상담 파이프라인, 당월 렌탈 매출을 한곳에서 관제합니다.</p>
          </div>
          <div className="admin-dashboard-actions">
            <Button size="sm" style={{ background: "#0284c7", color: "#fff", fontWeight: 700 }} onClick={() => setManualModalOpen(true)}>
              + 신규 고객 등록
            </Button>
            <AgentGoalTracker completedCalls={requests.filter((r) => r.leadStage === "consulting" || r.leadStage === "won").length} monthlyContracts={requests.filter((r) => r.leadStage === "won").length} />
            <Button variant="outline" size="sm" onClick={refetchAll}>
              <RefreshCw size={14} className="mr-1" /> 실시간 새로고침
            </Button>
            <Button variant="outline" size="sm" onClick={navigateCustomers}>
              <PhoneCall size={14} className="mr-1" /> 상담 CRM 이동
            </Button>
            {userRole === "president" && (
              <Button size="sm" style={{ background: "#a25530", color: "#fff" }} onClick={() => (window.location.href = "/admin/approvals")}>
                <ShieldCheck size={14} className="mr-1" /> 승인 센터
              </Button>
            )}
          </div>
        </header>

        {/* 1. 골든타임 30분 긴급 경보 & 4대 핵심 매출 KPI */}
        <AdminDashboardSlaKpi
          requests={requests}
          partnerLeads={partnerLeads}
          onNavigateCustomers={navigateCustomers}
          onNavigatePartners={navigatePartners}
        />

        {/* 2. 설치 D+3일 선제 안심 해피콜 큐 (14일 철회 방어) - 개발자 데모 전용 */}
        {userRole === "developer" && <AdminHappyCallQueueWidget />}

        {/* 3. 지점 상담원 실시간 관제 레이더 */}
        <AdminAgentRadarBoard />

        {/* 4. 최근 실시간 인입 피드 & 상담원별 가동 현황 */}
        <AdminDashboardLiveFeed
          requests={requests}
          users={users}
          onNavigateCustomers={navigateCustomers}
        />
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
