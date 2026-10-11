import React, { useState, useMemo } from "react";
import { Download, Eye } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { fmtKst } from "@/lib/adminDate";
import { toast } from "sonner";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
import { useLeadInbox } from "@/hooks/useLeadInbox";
import { AdminBentoKpiGrid } from "./AdminBentoKpiGrid";
import { AdminLeadDetailDrawer } from "./AdminLeadDetailDrawer";
import { AdminYearMonthArchiveBar } from "./AdminYearMonthArchiveBar";
import { ClaimLeadButton } from "./ClaimLeadButton";
import { ExperienceState } from "@/components/ExperienceState";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";

const STAGES = [
  { id: "new", label: "신규 접수", color: "var(--admin-accent-text)" }, { id: "remote-request", label: "비대면 요청", color: "var(--admin-success-text)" }, { id: "consulting", label: "통화 상담 중", color: "var(--admin-warning-text)" }, { id: "installation_review", label: "실측/방문 예약", color: "var(--admin-accent-text)" }, { id: "won", label: "계약 체결", color: "var(--admin-success-text)" }, { id: "lost", label: "보류/취소", color: "var(--admin-text-muted)" },
] as const;

export function AdminKanbanCRM() {
  const [selectedLead, setSelectedLead] = useState<any | null>(null);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number | "ALL">(new Date().getMonth() + 1);
  const meQuery = trpc.admin.me.useQuery();
  const leadInbox = useLeadInbox();
  const isExcelExportEnabled = useFeatureFlags().isEnabled("excel_data_export");

  const allRequests = (leadInbox.items ?? []) as any[];

  const leadCountByMonth = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const r of allRequests) {
      const d = new Date(r.createdAt || r.preferredAt);
      if (d.getFullYear() === selectedYear) counts[d.getMonth() + 1] = (counts[d.getMonth() + 1] || 0) + 1;
    }
    return counts;
  }, [allRequests, selectedYear]);

  const filteredRequests = useMemo(() => {
    return allRequests.filter((r) => {
      const d = new Date(r.createdAt || r.preferredAt);
      if (d.getFullYear() !== selectedYear) return false;
      if (selectedMonth !== "ALL" && d.getMonth() + 1 !== selectedMonth) return false;
      return true;
    });
  }, [allRequests, selectedYear, selectedMonth]);

  const totalLeads = filteredRequests.length;
  const contactingLeads = filteredRequests.filter((r) => r.leadStage === "consulting" || r.leadStage === "installation_review").length;
  const closedLeads = filteredRequests.filter((r) => r.leadStage === "won").length;

  const role = meQuery.data?.role;
  const canExport = role === "president" || role === "manager" || role === "super_admin";

  const handleExportCsv = () => {
    if (!canExport) return toast.error("엑셀 다운로드 권한이 없습니다.");
    if (!isExcelExportEnabled) return toast.error("현재 엑셀 다운로드가 잠금(OFF)되어 있습니다.");
    if (!filteredRequests.length) return toast.error("내보낼 상담 데이터가 없습니다.");
    const headers = ["접수번호", "고객명", "연락처", "이메일", "상담희망시간", "약정기간", "월합산요금", "진행단계", "상담원", "접수일시"];
    const rows = filteredRequests.map((r) => [r.id, r.name, r.phone, r.email ?? "", fmtKst(r.preferredAt), r.planJson?.term ?? "", r.planJson?.monthlyTotal ? `${r.planJson.monthlyTotal}원` : "", r.leadStage, r.assigneeName ?? "미배정", fmtKst(r.createdAt)]);
    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))].join("\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csvContent], { type: "text/csv;charset=utf-8;" }));
    link.download = `COWAY_${selectedMonth === "ALL" ? `${selectedYear}년전체` : `${selectedYear}년${selectedMonth}월`}_고객상담대장.csv`;
    link.click();
    toast.success("상담 대장이 성공적으로 다운로드되었습니다.");
  };

  return (
    <div style={{ marginBottom: "24px" }}>
      <AdminYearMonthArchiveBar selectedYear={selectedYear} selectedMonth={selectedMonth} onYearChange={setSelectedYear} onMonthChange={setSelectedMonth} leadCountByMonth={leadCountByMonth} />
      <AdminBentoKpiGrid totalLeads={totalLeads} contactingLeads={contactingLeads} closedLeads={closedLeads} />

      {leadInbox.isLoading ? (
        <ExperienceState kind="loading" title="상담 파이프라인 로딩 중" description="상담 목록을 불러오고 있습니다..." className="my-6" />
      ) : leadInbox.isError ? (
        <ExperienceState kind="error" title={ADMIN_STATE_TEXT.loadFailTitle} description={leadInbox.error?.message || "파이프라인 조회 오류"} actionLabel={ADMIN_STATE_TEXT.retry} onAction={() => leadInbox.refetch()} className="my-6" />
      ) : (
        <div style={{ background: "var(--admin-card)", padding: "20px", borderRadius: "14px", border: "1px solid var(--admin-card-border)", backdropFilter: "blur(16px)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
            <div>
              <h3 style={{ fontSize: "16px", fontWeight: 800, margin: 0, color: "var(--admin-text-main)" }}>
                📋 {selectedYear}년 {selectedMonth === "ALL" ? "전체" : `${selectedMonth}월`} 상담 파이프라인 ({totalLeads}건)
              </h3>
              <p style={{ fontSize: "12px", color: "var(--admin-text-muted)", margin: "4px 0 0" }}>
                카드를 클릭하면 상세 고객 정보와 상담 타임라인 드로어가 열립니다.
              </p>
            </div>

            {canExport && (
              <button
                type="button"
                onClick={handleExportCsv}
                style={{
                  display: "flex", alignItems: "center", gap: "6px", background: isExcelExportEnabled ? "var(--admin-success)" : "var(--admin-text-main)",
                  color: "var(--admin-on-accent)", border: "none", padding: "8px 14px", borderRadius: "8px", fontSize: "12px", fontWeight: 700,
                  cursor: isExcelExportEnabled ? "pointer" : "not-allowed", boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
                }}
              >
                <Download size={14} /> {selectedMonth === "ALL" ? `${selectedYear}년 전체 엑셀` : `${selectedMonth}월 대장 엑셀`}
              </button>
            )}
          </div>

          {filteredRequests.length === 0 ? (
            <ExperienceState kind="empty" title="상담 리드가 없습니다" description="선택한 기간에 접수된 상담 내역이 없습니다." className="my-6" />
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px", alignItems: "flex-start" }}>
              {STAGES.map((stage) => {
                const stageItems = filteredRequests.filter((r) => (r.leadStage ?? "new") === stage.id);
                return (
                  <div key={stage.id} style={{ background: "var(--admin-bg)", borderRadius: "10px", padding: "12px", border: "1px solid var(--admin-card-border)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px", paddingBottom: "6px", borderBottom: "1px solid var(--admin-card-border)" }}>
                      <span style={{ fontSize: "12px", fontWeight: 800, color: stage.color }}>{stage.label}</span>
                      <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--admin-text-muted)" }}>{stageItems.length}</span>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px", minHeight: "60px" }}>
                      {stageItems.map((item) => {
                        const isDelayed = (item.leadStage ?? "new") === "new" && (Date.now() - new Date(item.createdAt || item.preferredAt).getTime() > 30 * 60 * 1000);
                        return (
                      <div
                        key={item.id}
                        onClick={() => setSelectedLead(item)}
                        title={isDelayed ? "골든타임(30분) 초과 미응대 상담" : undefined}
                        style={{ background: "var(--admin-card)", border: isDelayed ? "1px solid var(--admin-danger)" : "1px solid var(--admin-card-border)", borderRadius: "8px", padding: "10px", cursor: "pointer" }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            <strong style={{ fontSize: "13px", color: isDelayed ? "#f87171" : "var(--admin-text-main)" }}>{item.name}</strong>
                            {Boolean((item as any).quoteOutdated) && (
                              <span className="admin-chip-danger" style={{ fontSize: "9px", padding: "1px 5px", borderRadius: "4px", fontWeight: 600 }}>
                                견적가 변경됨
                              </span>
                            )}
                            {Number((item as any).reapplyCount || 0) > 1 && (
                              <span className="admin-chip-warning" style={{ fontSize: "9px", padding: "1px 5px", borderRadius: "4px", fontWeight: 600 }}>
                                재신청 {(item as any).reapplyCount}회
                              </span>
                            )}
                          </div>
                          <small style={{ fontSize: "10px", color: "var(--admin-success-text)" }}>{fmtKst(item.preferredAt, { month: "numeric", day: "numeric" })}</small>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "2px 0 6px" }}>
                          <p style={{ margin: 0, fontSize: "11px", color: "var(--admin-text-muted)" }}>{item.phone}</p>
                          <div style={{ display: "flex", gap: "4px" }}>
                            {((item as any).referralCode || (item as any).source?.rc) && (
                              <span style={{ fontSize: "9px", background: "rgba(59, 130, 246, 0.2)", color: "var(--admin-accent-text)", padding: "1px 4px", borderRadius: "3px" }}>
                                🤝 {String((item as any).referralCode || (item as any).source?.rc)}
                              </span>
                            )}
                            {(item as any).source && (
                              <span style={{ fontSize: "9px", background: "rgba(52, 211, 153, 0.15)", color: "var(--admin-success-text)", padding: "1px 4px", borderRadius: "3px" }}>
                                {(item as any).source.utm_source || (item as any).source.cta || "web"}
                              </span>
                            )}
                          </div>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span style={{ fontSize: "10px", color: "var(--admin-success-text)" }}>{item.planJson?.monthlyTotal ? `${item.planJson.monthlyTotal.toLocaleString()}원/월` : "-"}</span>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            <ClaimLeadButton consultationId={item.id} assigneeId={item.assigneeId} currentUserId={meQuery.data?.openId} />
                            <Eye size={12} color="var(--admin-success-text)" />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  )}

      {selectedLead && (
        <AdminLeadDetailDrawer
          consultation={{
            id: selectedLead.id,
            customerName: selectedLead.name,
            phone: selectedLead.phone,
            region: selectedLead.region,
            status: selectedLead.leadStage || selectedLead.status || "new",
            preferredTime: selectedLead.preferredAt ? String(selectedLead.preferredAt) : null,
            assigneeId: selectedLead.assigneeId,
            assigneeName: selectedLead.assigneeName,
            quoteSnapshot: selectedLead.quoteSnapshot,
          }}
          onClose={() => setSelectedLead(null)}
        />
      )}
    </div>
  );
}
