import React, { useState, useMemo } from "react";
import { Eye } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { fmtKst } from "@/lib/adminDate";
import { ymdKst } from "../../../../shared/kst";
import { useLeadInbox } from "@/hooks/useLeadInbox";
import { AdminBentoKpiGrid } from "./AdminBentoKpiGrid";
import { AdminInboxExportButton } from "./AdminInboxExportButton";
import { AdminLeadDetailDrawer } from "./AdminLeadDetailDrawer";
import { AdminLeadDateQuickBar } from "./AdminLeadDateQuickBar";
import { ClaimLeadButton } from "./ClaimLeadButton";
import { kanbanColumnOf } from "./kanbanColumn";
import { ExperienceState } from "@/components/ExperienceState";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { DATE_RANGE_TEXTS } from "@/lib/customerSearchTexts";
import {
  LeadRange,
  inRange,
  countByMonthKst,
  formatRangeName,
} from "@/lib/leadDateRange";

const STAGES = [
  { id: "new", label: "신규 접수", color: "var(--admin-accent-text)" },
  { id: "remote-request", label: "비대면 요청", color: "var(--admin-success-text)" },
  { id: "consulting", label: "통화 상담 중", color: "var(--admin-warning-text)" },
  { id: "installation_review", label: "실측/방문 예약", color: "var(--admin-accent-text)" },
  { id: "won", label: "계약 체결", color: "var(--admin-success-text)" },
  { id: "lost", label: "보류/취소", color: "var(--admin-text-muted)" },
] as const;

export function AdminKanbanCRM() {
  const [selectedLead, setSelectedLead] = useState<any | null>(null);
  const meQuery = trpc.admin.me.useQuery();
  const leadInbox = useLeadInbox();

  const [dateRange, setDateRange] = useState<LeadRange>(() => {
    const todayYmd = ymdKst(new Date());
    return {
      kind: "month",
      year: Number(todayYmd.slice(0, 4)),
      month: Number(todayYmd.slice(5, 7)),
    };
  });

  const allRequests = (leadInbox.items ?? []) as any[];

  const leadCountByMonth = useMemo(() => {
    const targetYear = dateRange.kind === "month" ? dateRange.year : Number(ymdKst(new Date()).slice(0, 4));
    return countByMonthKst(allRequests, targetYear);
  }, [allRequests, dateRange]);

  const filteredRequests = useMemo(() => {
    return allRequests.filter((r) => inRange(r.createdAt || r.preferredAt, dateRange));
  }, [allRequests, dateRange]);

  const totalLeads = filteredRequests.length;
  const contactingLeads = filteredRequests.filter((r) => r.leadStage === "consulting" || r.leadStage === "installation_review").length;
  const closedLeads = filteredRequests.filter((r) => r.leadStage === "won").length;

  return (
    <div style={{ marginBottom: "24px" }}>
      <AdminLeadDateQuickBar range={dateRange} onRangeChange={setDateRange} leadCountByMonth={leadCountByMonth} />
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
                {DATE_RANGE_TEXTS.pipelineTitle(formatRangeName(dateRange), totalLeads)}
              </h3>
              <p style={{ fontSize: "12px", color: "var(--admin-text-muted)", margin: "4px 0 0" }}>
                {DATE_RANGE_TEXTS.pipelineSubtitle}
              </p>
            </div>

            <AdminInboxExportButton />
          </div>

          {filteredRequests.length === 0 ? (
            <ExperienceState kind="empty" title={DATE_RANGE_TEXTS.emptyTitle} description={DATE_RANGE_TEXTS.emptyDesc} className="my-6" />
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px", alignItems: "flex-start" }}>
              {STAGES.map((stage) => {
                const stageItems = filteredRequests.filter((r) => kanbanColumnOf(r.leadStage) === stage.id);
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
                            data-lead-card=""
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
                                {Boolean((item as any).referralCode ?? (item as any).source?.partnerCode) && (
                                  <span data-user-content style={{ fontSize: "9px", background: "color-mix(in srgb, var(--admin-info-text) 14%, var(--admin-card))", color: "var(--admin-info-text)", padding: "1px 4px", borderRadius: "3px" }}>
                                    🤝 {String((item as any).referralCode ?? (item as any).source?.partnerCode)}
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
            customerName: selectedLead.customerName || selectedLead.name,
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
