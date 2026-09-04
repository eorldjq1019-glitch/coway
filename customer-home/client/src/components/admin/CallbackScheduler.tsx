import React, { useState } from "react";
import { toast } from "sonner";
import { trpc } from "../../lib/trpc";
import { withFeedback } from "../../lib/adminMutationFeedback";
import { useI18n } from "@/lib/i18n/useI18n";
import { Calendar, Bell, Loader2, Check } from "lucide-react";

interface CallbackSchedulerProps {
  consultationId: string;
  onScheduled?: () => void;
}

export const CallbackScheduler: React.FC<CallbackSchedulerProps> = ({
  consultationId,
  onScheduled,
}) => {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const defaultDate = new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10);
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState("14:00");
  const [note, setNote] = useState("");
  const [notifyEnabled, setNotifyEnabled] = useState(true);
  const [scheduledSuccess, setScheduledSuccess] = useState(false);

  const scheduleMut = trpc.leadTimeline.scheduleCallback.useMutation();

  const handleRequestNotification = async () => {
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "default") {
        await Notification.requestPermission();
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const scheduledDateTime = new Date(`${date}T${time}:00`);
    if (scheduledDateTime.getTime() <= Date.now()) {
      toast.error(t("callback.futureOnlyError"));
      return;
    }

    if (notifyEnabled) {
      await handleRequestNotification();
      // 15분 전 로컬 타이머 예약 (브라우저 세션 유지 시)
      const diffMs = scheduledDateTime.getTime() - Date.now() - 15 * 60 * 1000;
      if (diffMs > 0 && diffMs < 24 * 3600 * 1000) {
        setTimeout(() => {
          if (Notification.permission === "granted") {
            new Notification(t("callback.notifyTitle"), {
              body: `${t("callback.notifyBody")} (${time}) - ${note || t("callback.noNote")}`,
              icon: "/favicon.ico",
            });
          }
        }, diffMs);
      }
    }

    scheduleMut.mutate(
      {
        consultationId,
        callbackAt: scheduledDateTime.toISOString(),
        note: note.trim() || undefined,
      },
      withFeedback(utils, {
        success: "재통화 일정이 등록되었습니다",
        invalidate: [
          () => utils.leadTimeline.invalidate(),
          () => utils.consultations.invalidate(),
        ],
        onSuccess: () => {
          setScheduledSuccess(true);
          setTimeout(() => setScheduledSuccess(false), 3000);
          onScheduled?.();
        },
      })
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-cyan-400" />
          <h4 className="text-sm font-semibold text-slate-200">{t("callback.title")}</h4>
        </div>
        <button
          type="button"
          onClick={() => {
            setNotifyEnabled(!notifyEnabled);
            handleRequestNotification();
          }}
          className={`flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
            notifyEnabled ? "bg-cyan-500/20 text-cyan-300" : "bg-slate-800 text-slate-500"
          }`}
        >
          <Bell className="h-3 w-3" />
          <span>{notifyEnabled ? t("callback.notifyOn") : t("callback.notifyOff")}</span>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1 block text-[11px] text-slate-400">{t("callback.dateLabel")}</label>
          <input
            type="date"
            value={date}
            min={new Date().toISOString().slice(0, 10)}
            onChange={(e) => setDate(e.target.value)}
            required
            className="w-full rounded-lg border border-slate-800 bg-slate-950/70 p-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-slate-400">{t("callback.timeLabel")}</label>
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            required
            className="w-full rounded-lg border border-slate-800 bg-slate-950/70 p-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
          />
        </div>
      </div>

      <div>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t("callback.notePlaceholder")}
          className="w-full rounded-lg border border-slate-800 bg-slate-950/70 p-2 text-xs text-slate-200 placeholder-slate-600 focus:border-cyan-500 focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={scheduleMut.isPending}
        className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-800 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 disabled:opacity-50"
      >
        {scheduleMut.isPending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
        ) : scheduledSuccess ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-400" />
            <span className="text-emerald-400">{t("callback.scheduled")}</span>
          </>
        ) : (
          <span>{t("callback.submit")}</span>
        )}
      </button>
    </form>
  );
};
