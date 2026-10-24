import React, { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { ymdKst } from "@shared/kst";
import { isWon } from "@shared/leadOutcome";
import { useLeadInbox } from "@/hooks/useLeadInbox";
import { AdminBentoKpiGrid } from "./AdminBentoKpiGrid";
import { AdminInboxExportButton } from "./AdminInboxExportButton";
import { AdminLeadDetailDrawer } from "./AdminLeadDetailDrawer";
import { AdminLeadDateQuickBar } from "./AdminLeadDateQuickBar";
import { kanbanColumnOf, KanbanColumn } from "./kanbanColumn";
import { KanbanCard } from "./kanban/KanbanCard";
import { useKanbanDrag } from "./kanban/useKanbanDrag";
import { ExperienceState } from "@/components/ExperienceState";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { DATE_RANGE_TEXTS } from "@/lib/customerSearchTexts";
import { LeadRange, inRange, countByMonthKst, formatRangeName } from "@/lib/leadDateRange";

const STAGES: readonly { id: KanbanColumn; label: string; color: string }[] = [
  { id: "new", label: "신규 접수", color: "var(--admin-accent-text)" },
  { id: "remote-request", label: "비대면 요청", color: "var(--admin-success-text)" },
  { id: "consulting", label: "통화 상담 중", color: "var(--admin-warning-text)" },
  { id: "installation_review", label: "실측/방문 예약", color: "var(--admin-accent-text)" },
  { id: "won", label: "계약 체결", color: "var(--admin-success-text)" },
  { id: "lost", label: "보류/취소", color: "var(--admin-text-muted)" },
];

export function AdminKanbanCRM() {
  const [selectedLead, setSelectedLead] = useState<any | null>(null);
  const meQuery = trpc.admin.me.useQuery();
  const leadInbox = useLeadInbox();
  const drag = useKanbanDrag({ onUpdateStage: leadInbox.updateStage, onRefresh: leadInbox.refetch });

  const [dateRange, setDateRange] = useState<LeadRange>(() => {
    const todayYmd = ymdKst(new Date());
    return { kind: "month", year: Number(todayYmd.slice(0, 4)), month: Number(todayYmd.slice(5, 7)) };
  });

  const allRequests = (leadInbox.items ?? []) as any[];
  const leadCountByMonth = useMemo(() => {
    const targetYear = dateRange.kind === "month" ? dateRange.year : Number(ymdKst(new Date()).slice(0, 4));
    return countByMonthKst(allRequests, targetYear);
  }, [allRequests, dateRange]);

  const filteredRequests = useMemo(() => allRequests.filter((r) => inRange(r.createdAt || r.preferredAt, dateRange)), [allRequests, dateRange]);
  const totalLeads = filteredRequests.length;
  const contactingLeads = filteredRequests.filter((r) => r.leadStage === "consulting" || r.leadStage === "installation_review").length;
  const closedLeads = filteredRequests.filter(isWon).length;

  return (
    <div style={{ marginBottom: "24px" }} data-lead-card-board="">
      <AdminLeadDateQuickBar range={dateRange} onRangeChange={setDateRange} leadCountByMonth={leadCountByMonth} />
      <AdminBentoKpiGrid totalLeads={totalLeads} contactingLeads={contactingLeads} closedLeads={closedLeads} />

      {leadInbox.isLoading ? (
        <ExperienceState kind="loading" title="상담 진행 현황 로딩 중" description="상담 목록을 불러오고 있습니다..." className="my-6" />
      ) : leadInbox.isError ? (
        <ExperienceState kind="error" title={ADMIN_STATE_TEXT.loadFailTitle} description={leadInbox.error?.message || "목록 조회 오류"} actionLabel={ADMIN_STATE_TEXT.retry} onAction={() => leadInbox.refetch()} className="my-6" />
      ) : (
        <div style={{ background: "var(--admin-card)", padding: "20px", borderRadius: "14px", border: "1px solid var(--admin-card-border)", backdropFilter: "blur(16px)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
            <div>
              <div style={{ display: "flex", alignItems: "baseline", gap: "8px", flexWrap: "wrap" }}>
                <h3 style={{ fontSize: "16px", fontWeight: 800, margin: 0, color: "var(--admin-text-main)" }}>
                  📋 {formatRangeName(dateRange)} 상담 진행 현황 ({totalLeads}건)
                </h3>
                <span className="hidden sm:inline" style={{ fontSize: "11px", color: "var(--admin-text-muted)" }}>
                  (카드를 끌어서 단계를 바꿀 수 있습니다)
                </span>
              </div>
              <p style={{ fontSize: "12px", color: "var(--admin-text-muted)", margin: "4px 0 0" }}>
                카드를 누르면 고객 정보와 상담 기록 창이 열립니다. 카드를 다른 칸으로 끌어 놓으면 단계가 바뀝니다.
              </p>
            </div>
            <AdminInboxExportButton />
          </div>

          {filteredRequests.length === 0 ? (
            <ExperienceState kind="empty" title={DATE_RANGE_TEXTS.emptyTitle} description={DATE_RANGE_TEXTS.emptyDesc} className="my-6" />
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "14px", alignItems: "start" }}>
              {STAGES.map((stage) => {
                const stageItems = filteredRequests.filter((r) => kanbanColumnOf(r.leadStage) === stage.id);
                return (
                  <div
                    key={stage.id}
                    data-kanban-column={stage.id}
                    onDragOver={(e) => drag.handleDragOver(stage.id, e)}
                    onDragLeave={(e) => drag.handleDragLeave(stage.id, e)}
                    onDrop={(e) => drag.handleDrop(stage.id, e)}
                    style={{ background: "var(--admin-bg)", borderRadius: "10px", padding: "12px", border: "1px solid var(--admin-card-border)", ...drag.getColumnStyle(stage.id) }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px", paddingBottom: "6px", borderBottom: "1px solid var(--admin-card-border)" }}>
                      <span style={{ fontSize: "12px", fontWeight: 800, color: stage.color }}>{stage.label}</span>
                      <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--admin-text-muted)" }}>{stageItems.length}</span>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px", minHeight: stageItems.length === 0 ? 0 : "60px" }}>
                      {stageItems.length === 0 ? (
                        <div style={{ padding: "10px 0", textAlign: "center", fontSize: "12px", color: "var(--admin-text-muted)" }}>
                          고객 없음
                        </div>
                      ) : (
                        stageItems.map((item) => (
                          <KanbanCard
                            key={item.id}
                            item={item}
                            currentUserId={meQuery.data?.openId}
                            isUpdating={drag.updatingLeadId === item.id}
                            isDragging={drag.draggedLead?.id === item.id}
                            onSelect={setSelectedLead}
                            onDragStart={drag.handleDragStart}
                            onDragEnd={drag.handleDragEnd}
                          />
                        ))
                      )}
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

      {drag.choiceDialog && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "var(--admin-card)", border: "1px solid var(--admin-card-border)", borderRadius: "12px", padding: "20px", maxWidth: "340px", width: "90%" }}>
            <h4 style={{ margin: "0 0 8px", fontSize: "15px", fontWeight: 700, color: "var(--admin-text-main)" }}>
              {drag.choiceDialog.isWonLead ? "계약 취소 및 보류" : "보류 / 취소 선택"}
            </h4>
            <p style={{ margin: "0 0 12px", fontSize: "12px", color: "var(--admin-text-muted)" }}>'{drag.choiceDialog.leadName}' 상담의 변경할 상태를 선택해 주세요.</p>
            {drag.choiceDialog.isWonLead && (
              <div style={{ marginBottom: "12px" }}>
                <textarea
                  data-testid="admin-cancel-reason-input"
                  placeholder="계약 취소 사유를 2자 이상 입력해 주세요 (필수)"
                  value={drag.cancelReason}
                  onChange={(e) => drag.setCancelReason(e.target.value)}
                  style={{ width: "100%", height: "60px", fontSize: "12px", padding: "6px 8px", borderRadius: "6px", background: "var(--admin-bg)", border: "1px solid var(--admin-card-border)", color: "var(--admin-text-main)", resize: "none", boxSizing: "border-box" }}
                />
              </div>
            )}
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <button type="button" onClick={() => { const d = drag.choiceDialog!; drag.setChoiceDialog(null); drag.executeChange(d.leadId, "on_hold", "보류/재연락"); }} style={{ padding: "8px 12px", borderRadius: "6px", background: "var(--admin-bg)", border: "1px solid var(--admin-card-border)", color: "var(--admin-text-main)", fontSize: "13px", cursor: "pointer", fontWeight: 600 }}>
                ⏸️ 보류 (재연락 예정)
              </button>
              <button
                type="button"
                data-testid="admin-btn-cancel-won"
                disabled={Boolean(drag.choiceDialog.isWonLead && drag.cancelReason.trim().length < 2)}
                onClick={() => { const d = drag.choiceDialog!; drag.setChoiceDialog(null); drag.executeChange(d.leadId, "lost", "계약 취소", drag.cancelReason.trim()); }}
                style={{ padding: "8px 12px", borderRadius: "6px", background: "var(--admin-bg)", border: "1px solid var(--admin-card-border)", color: "var(--admin-danger, #ef4444)", fontSize: "13px", cursor: drag.choiceDialog.isWonLead && drag.cancelReason.trim().length < 2 ? "not-allowed" : "pointer", fontWeight: 600, opacity: drag.choiceDialog.isWonLead && drag.cancelReason.trim().length < 2 ? 0.5 : 1 }}
              >
                {drag.choiceDialog.isWonLead ? "❌ 계약 취소 (고객 취소)" : "❌ 취소 (실패/거절)"}
              </button>
              <button type="button" onClick={() => drag.setChoiceDialog(null)} style={{ padding: "6px 12px", borderRadius: "6px", background: "transparent", border: "none", color: "var(--admin-text-muted)", fontSize: "12px", cursor: "pointer" }}>
                그만두기 (닫기)
              </button>
            </div>
          </div>
        </div>
      )}

      {drag.confirmWonDialog && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "var(--admin-card)", border: "1px solid var(--admin-card-border)", borderRadius: "12px", padding: "20px", maxWidth: "340px", width: "90%" }}>
            <h4 style={{ margin: "0 0 8px", fontSize: "15px", fontWeight: 700, color: "var(--admin-text-main)" }}>계약 체결 확인</h4>
            <p style={{ margin: "0 0 16px", fontSize: "12px", color: "var(--admin-text-muted)" }}>'{drag.confirmWonDialog.leadName}' 상담을 <strong>[계약 체결]</strong> 상태로 변경하시겠습니까?</p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button type="button" onClick={() => drag.setConfirmWonDialog(null)} style={{ padding: "6px 12px", borderRadius: "6px", background: "var(--admin-bg)", border: "1px solid var(--admin-card-border)", color: "var(--admin-text-muted)", fontSize: "12px", cursor: "pointer" }}>취소</button>
              <button type="button" onClick={() => { const d = drag.confirmWonDialog!; drag.setConfirmWonDialog(null); drag.executeChange(d.leadId, "won", "계약 체결"); }} style={{ padding: "6px 14px", borderRadius: "6px", background: "var(--admin-accent-text, #10b981)", border: "none", color: "var(--admin-on-accent)", fontSize: "12px", fontWeight: 700, cursor: "pointer" }}>확인</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
