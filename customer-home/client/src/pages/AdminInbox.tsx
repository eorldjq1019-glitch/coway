import React, { useState } from "react";
import { useI18n } from "@/lib/i18n/useI18n";
import { fmtKst, fmtRelativeKst } from "@/lib/adminDate";
import AdminShell from "./AdminShell";
import { AdminLeadDetailDrawer } from "../components/admin/AdminLeadDetailDrawer";
import { LeadInboxPanel } from "../components/admin/LeadInboxPanel";
import { AdminInboxExportButton } from "../components/admin/AdminInboxExportButton";
import { HqReportExportButton } from "../components/admin/HqReportExportButton";
import { AdminInboxFilterChips } from "../components/admin/AdminInboxFilterChips";
import { trpc } from "@/lib/trpc";
import { useAdminInboxQueries, type AdminInboxTabType } from "./adminInboxQueries";
import { ExperienceState } from "@/components/ExperienceState";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { isSlaUrgent } from "@/lib/slaUrgency";
import { Inbox, Clock, Calendar, Phone, RefreshCw } from "lucide-react";
import { STAGE_LABELS } from "../components/admin/AdminCustomerTable";

const maskPhone = (p?: string) => (!p ? "—" : p.replace(/(\d{3})-?(\d{4})-?(\d{4})/, "$1-****-$3"));

export const AdminInbox: React.FC = () => {
  const { t } = useI18n();
  const [scope, setScope] = useState<"my" | "branch">("my"), [statusTab, setStatusTab] = useState<AdminInboxTabType>("all");
  const [marketingOnly, setMarketingOnly] = useState(false), [source, setSource] = useState<string | undefined>(undefined);
  const [selectedLead, setSelectedLead] = useState<any | null>(null), [realtimeMode, setRealtimeMode] = useState(false);

  const me = trpc.admin.me.useQuery(), role = me.data?.role ?? "";
  const canViewUnassignedScope = role === "president" || role === "super_admin";

  const {
    leads, leadsQuery, unassignedScopeQuery, agentPendingCount,
    isLoading, isError, errorMessage, refetchAll,
    hasMore, scanCapped, isTruncated, loadMore, isFetchingMore,
  } = useAdminInboxQueries({ scope, statusTab, marketingOnly, source, realtimeMode, canViewUnassignedScope });

  const shouldQueryUnassigned = statusTab === "unassigned" && canViewUnassignedScope;
  const isFetching = leadsQuery.isFetching || (shouldQueryUnassigned && unassignedScopeQuery.isFetching);

  return (
    <AdminShell eyebrow="LEAD INBOX" title={t("inbox.title", { defaultValue: "내 상담 목록" })}>
      <div className="flex h-full flex-col gap-4 p-3 sm:gap-6 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold text-[var(--admin-text-main)]">
              <Inbox className="h-6 w-6 text-[var(--admin-accent-text)]" />
              <span>{t("inbox.title", { defaultValue: "내 상담 목록" })}</span>
            </h2>
            <p className="text-xs text-[var(--admin-text-muted)]">{t("inbox.subtitle", { defaultValue: "내게 배정된 상담과 실시간 SLA 마감 리스트" })}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setRealtimeMode((prev) => !prev)}
              className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium border transition-colors ${realtimeMode ? "border-[var(--admin-success-border)] bg-[var(--admin-success-soft)] text-[var(--admin-success-text)]" : "border-[var(--admin-card-border)] bg-[var(--admin-card)] text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"}`}
              title={realtimeMode ? "15초마다 새로고침" : "60초마다 새로고침"}
            >
              {realtimeMode ? "자동 새로고침 켜짐" : "자동 새로고침 꺼짐"}
            </button>
            <AdminInboxExportButton />
            <HqReportExportButton />
            <div className="flex rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-1">
              <button onClick={() => setScope("my")} className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${scope === "my" ? "bg-[var(--admin-accent-glow)] text-[var(--admin-text-main)]" : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"}`}>
                {t("inbox.myLeads", { defaultValue: "내 배정 상담" })}
              </button>
              <button onClick={() => setScope("branch")} className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${scope === "branch" ? "bg-[var(--admin-accent-glow)] text-[var(--admin-text-main)]" : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"}`}>
                {t("inbox.branchLeads", { defaultValue: "지점 전체 상담" })}
              </button>
            </div>
            <button onClick={refetchAll} className="rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-2 text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]">
              <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--admin-card-border)] pb-3">
          <button onClick={() => setStatusTab("all")} className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${statusTab === "all" ? "bg-[var(--admin-card)] text-[var(--admin-text-main)] border border-[var(--admin-accent)]" : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"}`}>전체</button>
          <button onClick={() => setStatusTab("agent_pending_confirmation")} className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${statusTab === "agent_pending_confirmation" ? "bg-[var(--admin-warning-soft)] text-[var(--admin-warning-text)] border border-[var(--admin-warning-border)]" : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"}`}>
            <span>대리접수 대기</span>
            {agentPendingCount > 0 && <span className="rounded-full bg-[var(--admin-warning-soft)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--admin-warning-text)]">{agentPendingCount}</span>}
          </button>
          <button onClick={() => setStatusTab("unassigned")} className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${statusTab === "unassigned" ? "bg-[var(--admin-accent-glow)] text-[var(--admin-text-main)] border border-[var(--admin-accent)]" : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"}`}>미배정</button>
          <button onClick={() => setStatusTab("in_progress")} className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${statusTab === "in_progress" ? "bg-[var(--admin-accent-glow)] text-[var(--admin-text-main)] border border-[var(--admin-accent)]" : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"}`}>진행중</button>
        </div>

        <AdminInboxFilterChips marketingOnly={marketingOnly} onToggleMarketing={setMarketingOnly} source={source} onSourceChange={setSource} />

        {isLoading ? (
          <ExperienceState kind="loading" title="상담 목록을 불러오는 중" description="배정된 상담 목록을 불러오고 있습니다..." />
        ) : isError ? (
          <ExperienceState kind="error" title={ADMIN_STATE_TEXT.loadFailTitle} description={errorMessage} actionLabel={ADMIN_STATE_TEXT.retry} onAction={refetchAll} />
        ) : leads.length === 0 ? (
          <ExperienceState kind="empty" title="배정된 상담이 없습니다" description={t("inbox.empty", { defaultValue: "배정된 상담 리드가 없습니다." })} />
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {leads.map((lead) => {
                const isUrgent = isSlaUrgent(lead.slaDueAt), isSelected = selectedLead?.id === lead.id;
                return (
                  <div
                    key={lead.id}
                    onClick={() => setSelectedLead(lead)}
                    className={`cursor-pointer rounded-xl border p-3.5 sm:p-4 transition-all ${
                      isSelected
                        ? "border-[var(--admin-accent)] bg-[var(--admin-card)] shadow-sm ring-1 ring-[var(--admin-accent)]"
                        : "border-[var(--admin-card-border)] bg-[var(--admin-card)] hover:border-[var(--admin-card-border)] hover:bg-[var(--admin-accent-glow)]"
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-semibold text-[var(--admin-text-main)]">{lead.name}</span>
                      <div className="flex items-center gap-1">
                        {(lead as any).reissueRequestedAt && (
                          <span className="rounded bg-[var(--admin-warning-soft)] border border-[var(--admin-warning-border)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--admin-warning-text)]">
                            {t("inbox.reissueRequested") || "재발급 요청"}
                          </span>
                        )}
                        <span className="rounded bg-[var(--admin-bg)] border border-[var(--admin-card-border)] px-2 py-0.5 text-[11px] font-medium text-[var(--admin-text-muted)]">
                          {(STAGE_LABELS[lead.leadStage]?.label || lead.leadStage || "신규")}
                        </span>
                      </div>
                    </div>
                    <div className="space-y-1 text-xs text-[var(--admin-text-muted)]">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <Phone className="h-3 w-3 text-[var(--admin-text-muted)]" />
                          <span>{maskPhone(lead.phone)}</span>
                        </div>
                        <span className="text-[11px] text-[var(--admin-text-muted)] font-medium">담당: {lead.assigneeName || "미배정"}</span>
                      </div>
                      <div className={`flex items-center gap-1.5 ${isUrgent ? "font-semibold text-[var(--admin-danger)]" : ""}`}>
                        <Clock className="h-3 w-3" />
                        <span>SLA: {fmtRelativeKst(lead.slaDueAt)}</span>
                      </div>
                      {lead.callbackAt && (
                        <div className="flex items-center gap-1.5 text-[var(--admin-warning-text)]">
                          <Calendar className="h-3 w-3" />
                          <span>재통화: {fmtKst(lead.callbackAt, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                        </div>
                      )}
                      <LeadInboxPanel lead={lead} />
                    </div>
                  </div>
                );
              })}
            </div>
            {hasMore && (
              <div className="flex flex-col items-center justify-center gap-2 py-4">
                <button type="button" onClick={loadMore} disabled={isFetchingMore} className="rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-4 py-2 text-xs font-semibold text-[var(--admin-text-main)] transition-colors hover:bg-[var(--admin-card-border)] disabled:opacity-50">
                  {isFetchingMore ? <span className="flex items-center gap-1.5"><RefreshCw className="h-3.5 w-3.5 animate-spin" />{t("inbox.loadMore", { defaultValue: "더 보기" })}</span> : t("inbox.loadMore", { defaultValue: "더 보기" })}
                </button>
                {scanCapped && <p className="text-center text-xs text-[var(--admin-text-muted)]">{t("inbox.scanCapped", { defaultValue: "필터 결과를 더 찾는 중입니다. 더 보기를 다시 눌러 주세요" })}</p>}
              </div>
            )}
            {isTruncated && (
              <div data-testid="inbox-limit-text" className="py-2 text-center text-xs font-semibold" style={{ color: "var(--admin-text-muted)" }}>
                {t("inbox.truncated", { defaultValue: "최근 300건만 표시 중입니다 — 검색이나 필터로 좁혀 주세요" })}
              </div>
            )}
          </>
        )}

        {selectedLead && (
          <AdminLeadDetailDrawer
            consultation={{
              id: selectedLead.id, customerName: selectedLead.name, phone: selectedLead.phone, region: selectedLead.region,
              status: selectedLead.leadStage || selectedLead.status || "new",
              preferredTime: selectedLead.preferredTime || selectedLead.preferredAt ? String(selectedLead.preferredTime || selectedLead.preferredAt) : null,
              assigneeId: selectedLead.assigneeId, assigneeName: selectedLead.assigneeName, quoteSnapshot: selectedLead.quoteSnapshot,
            }}
            onClose={() => { setSelectedLead(null); refetchAll(); }}
          />
        )}
      </div>
    </AdminShell>
  );
};
export default AdminInbox;
