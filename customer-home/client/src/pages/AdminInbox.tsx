import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import AdminShell from "./AdminShell";
import { AdminLeadDetailDrawer } from "../components/admin/AdminLeadDetailDrawer";
import { LeadInboxPanel } from "../components/admin/LeadInboxPanel";
import { AdminInboxExportButton } from "../components/admin/AdminInboxExportButton";
import { HqReportExportButton } from "../components/admin/HqReportExportButton";
import { ExperienceState } from "@/components/ExperienceState";
import { Inbox, Clock, Calendar, Phone, RefreshCw } from "lucide-react";

const maskPhone = (p?: string) => (!p ? "—" : p.replace(/(\d{3})-?(\d{4})-?(\d{4})/, "$1-****-$3"));
type TabType = "all" | "agent_pending_confirmation" | "unassigned" | "in_progress";

export const AdminInbox: React.FC = () => {
  const { t } = useI18n();
  const [scope, setScope] = useState<"my" | "branch">("my");
  const [statusTab, setStatusTab] = useState<TabType>("all");
  const [selectedLead, setSelectedLead] = useState<any | null>(null);
  const [realtimeMode, setRealtimeMode] = useState(false);

  const isUnassigned = statusTab === "unassigned";
  const mainInput = isUnassigned
    ? { scope: "branch" as const, status: "unassigned" }
    : statusTab === "all" ? { scope } : { scope, status: statusTab };
  const queryOpts = { refetchInterval: realtimeMode ? 15000 : 60000, refetchIntervalInBackground: false };

  const leadsQuery = trpc.leadInbox.list.useQuery(mainInput, queryOpts);
  const unassignedScopeQuery = trpc.leadInbox.list.useQuery({ scope: "unassigned" }, { ...queryOpts, enabled: isUnassigned });

  const rawList = isUnassigned
    ? [...(leadsQuery.data?.items ?? []), ...(unassignedScopeQuery.data?.items ?? [])]
    : (leadsQuery.data?.items ?? []);
  const seenIds = new Set<string>();
  const leads = (rawList as any[]).filter((item) => {
    if (!item?.id || seenIds.has(item.id)) return false;
    seenIds.add(item.id);
    return true;
  });

  const agentPendingCount = leadsQuery.data?.agentPendingCount ?? 0;
  const isLoading = leadsQuery.isLoading || (isUnassigned && unassignedScopeQuery.isLoading);
  const isError = leadsQuery.isError || (isUnassigned && unassignedScopeQuery.isError);
  const errorMessage = leadsQuery.error?.message || (isUnassigned ? unassignedScopeQuery.error?.message : undefined) || "리드 목록을 불러오지 못했습니다.";
  const refetchAll = () => {
    leadsQuery.refetch();
    if (isUnassigned) unassignedScopeQuery.refetch();
  };

  return (
    <AdminShell eyebrow="LEAD INBOX" title={t("inbox.title", { defaultValue: "상담원 인박스" })}>
      <div className="flex h-full flex-col gap-4 p-3 sm:gap-6 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold text-slate-100">
              <Inbox className="h-6 w-6 text-cyan-400" />
              <span>{t("inbox.title", { defaultValue: "상담원 인박스" })}</span>
            </h2>
            <p className="text-xs text-slate-400">{t("inbox.subtitle", { defaultValue: "내게 배정된 상담과 실시간 SLA 마감 리스트" })}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setRealtimeMode((prev) => !prev)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium border transition-colors ${
                realtimeMode
                  ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-300"
                  : "border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200"
              }`}
              title={realtimeMode ? "Realtime polling: 15s" : "Normal polling: 60s"}
            >
              Live {realtimeMode ? "ON" : "OFF"}
            </button>
            <AdminInboxExportButton />
            <HqReportExportButton />
            <div className="flex rounded-lg border border-slate-800 bg-slate-900 p-1">
              <button onClick={() => setScope("my")} className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${scope === "my" ? "bg-cyan-500/20 text-cyan-300" : "text-slate-400 hover:text-slate-200"}`}>
                {t("inbox.myLeads", { defaultValue: "내 배정 상담" })}
              </button>
              <button onClick={() => setScope("branch")} className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${scope === "branch" ? "bg-cyan-500/20 text-cyan-300" : "text-slate-400 hover:text-slate-200"}`}>
                {t("inbox.branchLeads", { defaultValue: "지점 전체 상담" })}
              </button>
            </div>
            <button onClick={refetchAll} className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-400 hover:text-white">
              <RefreshCw className={`h-4 w-4 ${(leadsQuery.isFetching || (isUnassigned && unassignedScopeQuery.isFetching)) ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {/* 상단 상태 탭 바 (전체 / 대리접수 대기 / 미배정 / 진행중) */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800/80 pb-3">
          <button onClick={() => setStatusTab("all")} className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${statusTab === "all" ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30" : "text-slate-400 hover:text-white"}`}>
            전체
          </button>
          <button onClick={() => setStatusTab("agent_pending_confirmation")} className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${statusTab === "agent_pending_confirmation" ? "bg-amber-500/20 text-amber-300 border border-amber-500/30" : "text-slate-400 hover:text-white"}`}>
            <span>대리접수 대기</span>
            {agentPendingCount > 0 && <span className="rounded-full bg-amber-500/30 px-1.5 py-0.5 text-[11px] font-bold text-amber-300">{agentPendingCount}</span>}
          </button>
          <button onClick={() => setStatusTab("unassigned")} className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${statusTab === "unassigned" ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30" : "text-slate-400 hover:text-white"}`}>
            미배정
          </button>
          <button onClick={() => setStatusTab("in_progress")} className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${statusTab === "in_progress" ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30" : "text-slate-400 hover:text-white"}`}>
            진행중
          </button>
        </div>

        {isLoading ? (
          <ExperienceState kind="loading" title="리드 인박스 조회 중" description="배정된 상담 목록을 불러오고 있습니다..." />
        ) : isError ? (
          <ExperienceState kind="error" title="조회 실패" description={errorMessage} actionLabel="다시 시도" onAction={refetchAll} />
        ) : leads.length === 0 ? (
          <ExperienceState kind="empty" title="인박스가 비어 있습니다" description={t("inbox.empty", { defaultValue: "배정된 상담 리드가 없습니다." })} />
        ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {leads.map((lead) => {
            const isUrgent = new Date(lead.slaDueAt).getTime() - Date.now() < 3600000;
            const isSelected = selectedLead?.id === lead.id;
            return (
              <div
                key={lead.id}
                onClick={() => setSelectedLead(lead)}
                className={`cursor-pointer rounded-xl border p-3.5 sm:p-4 transition-all ${
                  isSelected
                    ? "border-cyan-500/60 bg-slate-900/90 shadow-lg shadow-cyan-950/40 ring-1 ring-cyan-500/30"
                    : "border-slate-800/80 bg-slate-900/50 hover:border-slate-700 hover:bg-slate-900/80"
                }`}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-semibold text-slate-200">{lead.name}</span>
                  <div className="flex items-center gap-1">
                    {(lead as any).reissueRequestedAt && (
                      <span className="rounded bg-amber-500/20 border border-amber-500/40 px-1.5 py-0.5 text-[11px] font-bold text-amber-300">
                        {t("inbox.reissueRequested") || "재발급 요청"}
                      </span>
                    )}
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-400">
                      {lead.leadStage || "신규"}
                    </span>
                  </div>
                </div>
                <div className="space-y-1 text-xs text-slate-400">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Phone className="h-3 w-3 text-slate-500" />
                      <span>{maskPhone(lead.phone)}</span>
                    </div>
                    <span className="text-[11px] text-slate-400 font-medium">
                      담당: {lead.assigneeName || "미배정"}
                    </span>
                  </div>
                  <div className={`flex items-center gap-1.5 ${isUrgent ? "font-semibold text-rose-400" : ""}`}>
                    <Clock className="h-3 w-3" />
                    <span>SLA: {new Date(lead.slaDueAt).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}</span>
                  </div>
                  {lead.callbackAt && (
                    <div className="flex items-center gap-1.5 text-amber-300">
                      <Calendar className="h-3 w-3" />
                      <span>재통화: {new Date(lead.callbackAt).toLocaleString("ko-KR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                    </div>
                  )}
                  <LeadInboxPanel lead={lead} />
                </div>
              </div>
            );
          })}
        </div>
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
