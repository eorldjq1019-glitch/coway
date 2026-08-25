import React, { useState } from "react";
import { Download, Phone, Eye } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { AdminBentoKpiGrid } from "./AdminBentoKpiGrid";
import { AdminLeadDetailDrawer } from "./AdminLeadDetailDrawer";

const STAGES = [
  { id: "new", label: "신규 접수", color: "#3b82f6", bg: "#eff6ff" },
  { id: "consulting", label: "통화 상담 중", color: "#f59e0b", bg: "#fef3c7" },
  { id: "installation_review", label: "실측/방문 예약", color: "#8b5cf6", bg: "#f5f3ff" },
  { id: "won", label: "계약 체결", color: "#10b981", bg: "#ecfdf5" },
  { id: "lost", label: "보류/취소", color: "#6b7280", bg: "#f3f4f6" },
] as const;

export function AdminKanbanCRM() {
  const [selectedLead, setSelectedLead] = useState<any | null>(null);
  const meQuery = trpc.admin.me.useQuery();
  const requestsQuery = trpc.adminOps.consultationRequests.useQuery(undefined, { refetchInterval: 15000 });
  const updateMutation = trpc.adminOps.updateConsultationRequest.useMutation({
    onSuccess: () => {
      toast.success("상담 단계가 업데이트되었습니다.");
      requestsQuery.refetch();
    },
    onError: (error) => {
      toast.error(error.message || "요청에 실패했습니다.");
    },
  });

  const handleStageChange = (e: React.MouseEvent, id: string, nextStage: typeof STAGES[number]["id"]) => {
    e.stopPropagation();
    updateMutation.mutate({ id, leadStage: nextStage as any });
  };

  const requests = requestsQuery.data ?? [];
  const totalLeads = requests.length;
  const contactingLeads = requests.filter((r) => r.leadStage === "consulting" || r.leadStage === "installation_review").length;
  const closedLeads = requests.filter((r) => r.leadStage === "won").length;
  const canExport = meQuery.data?.role === "president" || meQuery.data?.role === "manager" || meQuery.data?.role === "developer" || meQuery.data?.role === "super_admin";

  const handleExportCsv = () => {
    if (!canExport) {
      toast.error("엑셀 다운로드는 지점장/대표 권한이 필요합니다.");
      return;
    }
    if (!requests.length) {
      toast.error("내보낼 상담 데이터가 없습니다.");
      return;
    }
    const headers = ["접수번호", "고객명", "연락처", "이메일", "상담희망시간", "약정기간", "월합산요금", "진행단계", "담당자", "접수일시"];
    const rows = requests.map((r) => [
      r.id, r.name, r.phone, r.email ?? "", new Date(r.preferredAt).toLocaleString("ko-KR"),
      r.planJson?.term ?? "", r.planJson?.monthlyTotal ? `${r.planJson.monthlyTotal}원` : "",
      r.leadStage, r.assigneeName ?? "미배정", new Date(r.createdAt).toLocaleString("ko-KR"),
    ]);
    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `coway_consultations_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("상담 이력 CSV가 안전하게 다운로드되었습니다.");
  };

  return (
    <div style={{ marginBottom: "24px" }}>
      <AdminBentoKpiGrid
        totalLeads={totalLeads}
        contactingLeads={contactingLeads}
        closedLeads={closedLeads}
      />

      <div style={{ background: "#fff", padding: "20px", borderRadius: "8px", border: "1px solid #e5e7eb" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
          <div>
            <h3 style={{ fontSize: "16px", fontWeight: 700, margin: 0, color: "#1f2937" }}>
              📋 상담 관리 (CRM) 파이프라인
            </h3>
            <p style={{ fontSize: "12px", color: "#6b7280", margin: "4px 0 0" }}>
              카드를 클릭하면 상세 고객 정보와 상담 타임라인 드로어가 열립니다.
            </p>
          </div>
          {canExport && (
            <button
              onClick={handleExportCsv}
              style={{ display: "flex", alignItems: "center", gap: "6px", background: "#059669", color: "#fff", border: "none", padding: "8px 14px", borderRadius: "6px", fontSize: "12px", fontWeight: 600, cursor: "pointer" }}
            >
              <Download size={14} /> 엑셀/CSV 내보내기
            </button>
          )}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: `repeat(${STAGES.length}, 1fr)`, gap: "10px" }}>
          {STAGES.map((stage) => {
            const items = requests.filter((r) => r.leadStage === stage.id || (stage.id === "new" && !r.leadStage));
            return (
              <div key={stage.id} style={{ background: stage.bg, borderRadius: "6px", padding: "10px", border: `1px solid ${stage.color}33`, minHeight: "340px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px", paddingBottom: "4px", borderBottom: `2px solid ${stage.color}` }}>
                  <b style={{ fontSize: "12px", color: stage.color }}>{stage.label}</b>
                  <span style={{ background: stage.color, color: "#fff", borderRadius: "10px", padding: "1px 6px", fontSize: "10px", fontWeight: 700 }}>
                    {items.length}
                  </span>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {items.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => setSelectedLead({
                        id: String(item.id),
                        customerName: item.name,
                        phone: item.phone,
                        status: stage.label,
                        preferredTime: new Date(item.preferredAt).toLocaleString("ko-KR"),
                      })}
                      style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: "6px", padding: "10px", cursor: "pointer", boxShadow: "0 1px 2px rgba(0,0,0,0.04)" }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "4px" }}>
                        <b style={{ fontSize: "13px", color: "#111827" }}>{item.name}</b>
                        <Eye size={12} color="#9ca3af" />
                      </div>
                      <div style={{ fontSize: "11px", color: "#4b5563", marginBottom: "4px" }}>
                        📞 {item.phone ? item.phone.replace(/(\d{3})\d{4}(\d{4})/, "$1-****-$2") : "미제공"}
                      </div>
                      <div style={{ display: "flex", gap: "4px", justifyContent: "flex-end", marginTop: "6px" }}>
                        {stage.id === "new" && (
                          <button onClick={(e) => handleStageChange(e, item.id, "consulting")} style={{ fontSize: "10px", padding: "2px 6px", background: "#fef3c7", color: "#d97706", border: "1px solid #fde68a", borderRadius: "4px", cursor: "pointer" }}>
                            상담 시작 →
                          </button>
                        )}
                        {stage.id === "consulting" && (
                          <button onClick={(e) => handleStageChange(e, item.id, "installation_review")} style={{ fontSize: "10px", padding: "2px 6px", background: "#f5f3ff", color: "#7c3aed", border: "1px solid #ddd6fe", borderRadius: "4px", cursor: "pointer" }}>
                            실측 예약 →
                          </button>
                        )}
                        {stage.id === "installation_review" && (
                          <button onClick={(e) => handleStageChange(e, item.id, "won")} style={{ fontSize: "10px", padding: "2px 6px", background: "#ecfdf5", color: "#059669", border: "1px solid #a7f3d0", borderRadius: "4px", cursor: "pointer" }}>
                            계약 완료 🏆
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {selectedLead && (
        <AdminLeadDetailDrawer
          consultation={selectedLead}
          onClose={() => setSelectedLead(null)}
        />
      )}
    </div>
  );
}
