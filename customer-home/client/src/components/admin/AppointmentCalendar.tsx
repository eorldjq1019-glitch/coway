import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { fmtKst } from "@/lib/adminDate";
import { Calendar, Copy, Check, Clock, Wrench, Home } from "lucide-react";
import { withFeedback } from "@/lib/adminMutationFeedback";
import { ExperienceState } from "@/components/ExperienceState";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { toast } from "sonner";

export interface AppointmentCalendarProps {
  agentId?: string;
  consultationId?: string;
}

export const AppointmentCalendar: React.FC<AppointmentCalendarProps> = ({
  agentId,
  consultationId,
}) => {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const utils = trpc.useUtils();

  const appointmentsQuery = trpc.appointments.list.useQuery({
    agentId,
  });

  const allAppointments = appointmentsQuery.data || [];
  const appointments = consultationId
    ? allAppointments.filter((a: any) => a.consultationId === consultationId)
    : allAppointments;

  const issueTokenMut = trpc.appointments.issueCalendarToken.useMutation(
    withFeedback(utils, {
      success: "캘린더 연동 링크(ICS)가 복사되었습니다.",
      error: "캘린더 링크 발급에 실패했습니다.",
    })
  );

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
    } catch (err: any) {
      toast.error(err?.message || "캘린더 링크 발급에 실패했습니다.");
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
        {appointmentsQuery.isLoading ? (
          <ExperienceState kind="loading" title="예약 일정을 불러오는 중입니다..." description="방문 실측 및 설치 일정을 조회하고 있습니다." className="py-6" />
        ) : appointmentsQuery.isError ? (
          <ExperienceState kind="error" title="예약 일정을 불러오지 못했습니다." description={appointmentsQuery.error?.message || "일정 조회 중 오류가 발생했습니다."} actionLabel={ADMIN_STATE_TEXT.retry} onAction={() => appointmentsQuery.refetch()} className="py-6" />
        ) : appointments.length === 0 ? (
          <ExperienceState kind="empty" title="이 달 예약이 없습니다" description="새로운 방문 실측 또는 설치 일정을 등록해 보세요." className="py-6" />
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
                      {fmtKst(startDate, { month: "numeric", day: "numeric" })}{" "}
                      {fmtKst(startDate, { hour: "2-digit", minute: "2-digit" })}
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
