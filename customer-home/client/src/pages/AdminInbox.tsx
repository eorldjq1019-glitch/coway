import React, { useState } from "react";
import { trpc } from "../lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { ConsultResultForm } from "../components/admin/ConsultResultForm";
import { CallbackScheduler } from "../components/admin/CallbackScheduler";
import { Inbox, AlertCircle, Clock, Calendar, User, Phone, X, RefreshCw } from "lucide-react";

export const AdminInbox: React.FC = () => {
  const { t } = useI18n();
  const [scope, setScope] = useState<"my" | "branch">("my");
  const [selectedLead, setSelectedLead] = useState<any | null>(null);

  const leadsQuery = trpc.leadTimeline.inboxLeads.useQuery({ scope });
  const timelineQuery = trpc.leadTimeline.getTimeline.useQuery(
    { consultationId: selectedLead?.id || "" },
    { enabled: !!selectedLead?.id }
  );

  const leads = leadsQuery.data || [];

  return (
    <div className="flex h-full flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold text-slate-100">
            <Inbox className="h-6 w-6 text-cyan-400" />
            <span>{t("inbox.title")}</span>
          </h2>
          <p className="text-xs text-slate-400">{t("inbox.subtitle")}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-slate-800 bg-slate-900 p-1">
            <button
              onClick={() => setScope("my")}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                scope === "my" ? "bg-cyan-500/20 text-cyan-300" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {t("inbox.myLeads")}
            </button>
            <button
              onClick={() => setScope("branch")}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                scope === "branch" ? "bg-cyan-500/20 text-cyan-300" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {t("inbox.branchLeads")}
            </button>
          </div>
          <button
            onClick={() => leadsQuery.refetch()}
            className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-400 hover:text-white"
          >
            <RefreshCw className={`h-4 w-4 ${leadsQuery.isFetching ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {leads.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-2xl border border-slate-800/60 bg-slate-900/40 p-12 text-center text-slate-500">
          <p className="text-sm">{t("inbox.empty")}</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {leads.map((lead) => {
            const isUrgent = new Date(lead.slaDueAt).getTime() - Date.now() < 3600000;
            const isSelected = selectedLead?.id === lead.id;
            return (
              <div
                key={lead.id}
                onClick={() => setSelectedLead(lead)}
                className={`cursor-pointer rounded-xl border p-4 transition-all ${
                  isSelected
                    ? "border-cyan-500/60 bg-slate-900/90 shadow-lg shadow-cyan-950/40 ring-1 ring-cyan-500/30"
                    : "border-slate-800/80 bg-slate-900/50 hover:border-slate-700 hover:bg-slate-900/80"
                }`}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-semibold text-slate-200">{lead.name}</span>
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-400">
                    {lead.leadStage}
                  </span>
                </div>
                <div className="space-y-1 text-xs text-slate-400">
                  <div className="flex items-center gap-1.5">
                    <Phone className="h-3 w-3 text-slate-500" />
                    <span>{lead.phone}</span>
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
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedLead && (
        <div className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-slate-800 bg-slate-950 shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-800 p-4">
            <div>
              <h3 className="text-base font-bold text-slate-100">{selectedLead.name} 고객 상담</h3>
              <p className="text-xs text-slate-500">{selectedLead.phone}</p>
            </div>
            <button onClick={() => setSelectedLead(null)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-900 hover:text-white">
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            <ConsultResultForm
              consultationId={selectedLead.id}
              currentStage={selectedLead.leadStage}
              onSubmitted={() => {
                leadsQuery.refetch();
                timelineQuery.refetch();
              }}
            />

            <CallbackScheduler
              consultationId={selectedLead.id}
              onScheduled={() => {
                leadsQuery.refetch();
                timelineQuery.refetch();
              }}
            />

            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
              <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">{t("inbox.timelineTitle")}</h4>
              <div className="space-y-3">
                {(timelineQuery.data || []).length === 0 ? (
                  <p className="text-xs text-slate-500">{t("inbox.noTimeline")}</p>
                ) : (
                  (timelineQuery.data || []).map((act) => (
                    <div key={act.id} className="border-l-2 border-cyan-500/40 pl-3 text-xs">
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>{act.actorName}</span>
                        <span>{new Date(act.createdAt).toLocaleString("ko-KR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                      </div>
                      <p className="mt-1 text-slate-300">{act.note}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default AdminInbox;
