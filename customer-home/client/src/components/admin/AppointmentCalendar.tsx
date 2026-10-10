import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { fmtKst } from "@/lib/adminDate";
import { Calendar, Copy, Check, Clock, Wrench, Home } from "lucide-react";
import { withFeedback } from "@/lib/adminMutationFeedback";
import { ExperienceState } from "@/components/ExperienceState";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { toast } from "sonner";
import { canIssueCalendarToken } from "@/lib/adminUiPerms";
import { AppointmentCreateForm } from "./AppointmentCreateForm";

export interface AppointmentCalendarProps {
  agentId?: string;
  consultationId?: string;
  viewerRole?: string;
  customer?: {
    name: string;
    phone: string;
    address?: string;
    assigneeId?: string;
    assigneeName?: string;
  };
}

export const AppointmentCalendar: React.FC<AppointmentCalendarProps> = ({
  agentId,
  consultationId,
  viewerRole,
  customer,
}) => {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const utils = trpc.useUtils();
  const meQuery = trpc.admin.me.useQuery();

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

  const isSuperOrPres = viewerRole === "president" || viewerRole === "super_admin";
  const targetAssigneeId = agentId || (isSuperOrPres ? "all" : meQuery.data?.openId);

  const handleCopyIcsUrl = async () => {
    if (!targetAssigneeId) return;
    try {
      const res = await issueTokenMut.mutateAsync({
        assigneeId: targetAssigneeId,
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
    <div className="space-y-4 rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--admin-card-border)] pb-3">
        <div className="flex items-center gap-2">
          <Calendar className="h-5 w-5 text-[var(--admin-accent-text)]" />
          <div>
            <h4 className="text-sm font-bold text-[var(--admin-text-main)]">{t("appointment.calendarTitle")}</h4>
            <p className="text-[11px] text-[var(--admin-text-muted)]">{t("appointment.calendarSubtitle")}</p>
          </div>
        </div>

        {canIssueCalendarToken(viewerRole) && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyIcsUrl}
              disabled={!agentId && !meQuery.data}
              className="flex items-center gap-1.5 rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-3 py-1.5 text-xs font-medium text-[var(--admin-text-muted)] hover:border-[var(--admin-accent)] hover:text-[var(--admin-text-main)] disabled:opacity-50"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[var(--admin-success-text)]" /> : <Copy className="h-3.5 w-3.5 text-[var(--admin-accent-text)]" />}
              <span>{copied ? t("appointment.copied") : t("appointment.copyIcs")}</span>
            </button>
          </div>
        )}
      </div>

      {consultationId && customer && (
        <AppointmentCreateForm
          customer={{ consultationId, ...customer }}
          viewerRole={viewerRole}
        />
      )}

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
            const badgeBg = isInstall ? "bg-[var(--admin-accent-glow)] text-[var(--admin-accent-text)] ring-1 ring-[var(--admin-card-border)]" : "bg-[var(--admin-success-soft)] text-[var(--admin-success-text)] ring-1 ring-[var(--admin-success-border)]";
            const startDate = new Date(item.startAt);

            return (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-3 text-xs"
              >
                <div className="flex items-center gap-3">
                  <span className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold ${badgeBg}`}>
                    {isInstall ? <Wrench className="h-3 w-3" /> : <Home className="h-3 w-3" />}
                    {isInstall ? t("appointment.typeInstallation") : t("appointment.typeVisit")}
                  </span>
                  <div>
                    <div className="font-semibold text-[var(--admin-text-main)]">
                      {item.customerName} 고객님 ({item.phone})
                    </div>
                    {item.address && <div className="text-[11px] text-[var(--admin-text-muted)]">{item.address}</div>}
                  </div>
                </div>

                <div className="flex items-center gap-2 text-right">
                  <div className="flex items-center gap-1 text-[11px] text-[var(--admin-text-muted)]">
                    <Clock className="h-3 w-3 text-[var(--admin-accent-text)]" />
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
