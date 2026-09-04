import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { Calendar, Copy, Check, Clock, Wrench, Home, Plus } from "lucide-react";

export interface AppointmentCalendarProps {
  agentId?: string;
}

export const AppointmentCalendar: React.FC<AppointmentCalendarProps> = ({
  agentId,
}) => {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  const appointmentsQuery = trpc.appointments.list.useQuery({
    agentId,
  });

  const appointments = appointmentsQuery.data || [];
  const issueTokenMut = trpc.appointments.issueCalendarToken.useMutation();

  const handleCopyIcsUrl = async () => {
    try {
      const res = await issueTokenMut.mutateAsync({
        assigneeId: agentId || "all",
      });
      const origin = window.location.origin;
      const url = `${origin}${res.url}`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <Calendar className="h-5 w-5 text-cyan-400" />
          <div>
            <h4 className="text-sm font-bold text-slate-100">{t("appointment.calendarTitle")}</h4>
            <p className="text-[11px] text-slate-400">{t("appointment.calendarSubtitle")}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyIcsUrl}
            className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-700 hover:text-white"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5 text-cyan-400" />}
            <span>{copied ? t("appointment.copied") : t("appointment.copyIcs")}</span>
          </button>
        </div>
      </div>

      {/* 일정 목록 */}
      <div className="space-y-2.5">
        {appointments.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            {t("appointment.noAppointments")}
          </div>
        ) : (
          appointments.map((item) => {
            const isInstall = item.type === "installation";
            const badgeBg = isInstall ? "bg-blue-500/10 text-blue-400 ring-1 ring-blue-500/30" : "bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/30";
            const startDate = new Date(item.startAt);

            return (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-950/50 p-3 text-xs"
              >
                <div className="flex items-center gap-3">
                  <span className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold ${badgeBg}`}>
                    {isInstall ? <Wrench className="h-3 w-3" /> : <Home className="h-3 w-3" />}
                    {isInstall ? t("appointment.typeInstallation") : t("appointment.typeVisit")}
                  </span>
                  <div>
                    <div className="font-semibold text-slate-200">
                      {item.customerName} 고객님 ({item.phone})
                    </div>
                    {item.address && <div className="text-[11px] text-slate-400">{item.address}</div>}
                  </div>
                </div>

                <div className="flex items-center gap-2 text-right">
                  <div className="flex items-center gap-1 text-[11px] text-slate-400">
                    <Clock className="h-3 w-3 text-cyan-400" />
                    <span>
                      {startDate.toLocaleDateString("ko-KR", { month: "numeric", day: "numeric" })}{" "}
                      {startDate.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
export default AppointmentCalendar;
