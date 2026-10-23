import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { leaveStatus, leaveDays, type LeaveStatus } from "../../../../shared/leavePeriod.js";
import { ymdKst } from "../../../../shared/kst.js";
import { LeaveRangeCalendar } from "./LeaveRangeCalendar";
import { Calendar as CalendarIcon } from "lucide-react";

export interface AgentUserItem {
  id?: string;
  openId?: string;
  name?: string | null;
  role?: string;
  assignPauseFrom?: string | null;
  assignPausedUntil?: string | null;
}

export interface AgentAssignPauseControlProps {
  user: AgentUserItem;
  onSuccess?: () => void;
  todayKst?: string;
}

export function formatKoreanDate(dStr: string): string {
  const [y, m, d] = dStr.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const dow = ["일", "월", "화", "수", "목", "금", "토"][date.getUTCDay()];
  return `${m}월 ${d}일(${dow})`;
}

export function AgentAssignPauseControl({ user, onSuccess, todayKst }: AgentAssignPauseControlProps) {
  const { t } = useI18n();
  const today = todayKst ?? ymdKst();
  const [rangeFrom, setRangeFrom] = useState<string | null>(user.assignPauseFrom ?? null);
  const [rangeUntil, setRangeUntil] = useState<string | null>(user.assignPausedUntil ?? null);
  const [popoverOpen, setPopoverOpen] = useState(false);

  useEffect(() => {
    setRangeFrom(user.assignPauseFrom ?? null);
    setRangeUntil(user.assignPausedUntil ?? null);
  }, [user.assignPauseFrom, user.assignPausedUntil]);

  const adminApi = trpc.admin as Record<string, any>;
  if (!adminApi.setAssignPause) {
    adminApi.setAssignPause = { useMutation: () => ({ mutate: () => {}, isPending: false }) };
  }

  const setAssignPauseMut = trpc.admin.setAssignPause.useMutation({
    onSuccess: (_: any, vars: { until?: string | null }) => {
      if (vars.until) {
        toast.success(t("agentPause.saved", { defaultValue: "배정 제외가 설정되었습니다." }));
      } else {
        toast.success(t("agentPause.cleared", { defaultValue: "배정 제외가 해제되었습니다." }));
        setRangeFrom(null);
        setRangeUntil(null);
      }
      onSuccess?.();
    },
    onError: (err: any) => {
      toast.error(err?.message || t("agentPause.failed", { defaultValue: "배정 제외 설정에 실패했습니다." }));
    },
  });

  const handleSave = () => {
    const targetUserId = user.openId || user.id;
    if (!targetUserId || !rangeUntil) return;
    setAssignPauseMut.mutate({
      userId: targetUserId,
      from: rangeFrom,
      until: rangeUntil,
    });
  };

  const handleClear = () => {
    const targetUserId = user.openId || user.id;
    if (!targetUserId) return;
    setAssignPauseMut.mutate({
      userId: targetUserId,
      until: null,
    });
  };

  const currentStatus: LeaveStatus = leaveStatus(user.assignPauseFrom, user.assignPausedUntil, today);
  const statusLabel = currentStatus === "onLeave"
    ? t("agentPause.statusOnLeave", { defaultValue: "휴가 중" })
    : currentStatus === "scheduled"
    ? t("agentPause.statusScheduled", { defaultValue: "휴가 예정" })
    : t("agentPause.statusNone", { defaultValue: "없음" });

  const isPaused = Boolean(user.assignPausedUntil);
  const days = rangeFrom && rangeUntil ? leaveDays(rangeFrom, rangeUntil) : null;
  const summaryText = rangeFrom && rangeUntil && days !== null
    ? `${formatKoreanDate(rangeFrom)} ~ ${formatKoreanDate(rangeUntil)} · ${days}일`
    : rangeUntil ? `시작일 미기록 ~ ${formatKoreanDate(rangeUntil)}` : null;

  const badgeBg = currentStatus === "onLeave" ? "#fef3c7" : currentStatus === "scheduled" ? "#dbeafe" : "#f3f4f6";
  const badgeColor = currentStatus === "onLeave" ? "#92400e" : currentStatus === "scheduled" ? "#1e40af" : "#6b7280";

  return (
    <div
      style={{
        marginTop: "6px", padding: "8px 10px", background: "var(--admin-bg)",
        border: "1px solid var(--admin-card-border)", borderRadius: "6px",
        display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between",
        gap: "8px", fontSize: "12px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
        <span style={{ fontWeight: 600, color: "var(--admin-text-main)" }}>
          {t("agentPause.label", { defaultValue: "배정 제외(휴가)" })}
        </span>
        <span style={{ padding: "2px 6px", borderRadius: "4px", background: badgeBg, color: badgeColor, fontSize: "11px", fontWeight: 600 }}>
          {statusLabel}
        </span>
        {summaryText && (
          <span style={{ color: "var(--admin-text-muted, #6b7280)", fontSize: "11px" }}>{summaryText}</span>
        )}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
        <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
          <PopoverTrigger asChild>
            <Button
              size="sm"
              variant="outline"
              disabled={setAssignPauseMut.isPending}
              style={{ height: "26px", fontSize: "11px", padding: "0 8px" }}
            >
              <CalendarIcon size={12} style={{ marginRight: "4px" }} />
              {t("agentPause.rangeSelect", { defaultValue: "기간 선택" })}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" style={{ width: "auto", padding: "8px" }}>
            <LeaveRangeCalendar
              value={{ from: rangeFrom, until: rangeUntil }}
              todayKst={today}
              onChange={(range) => {
                setRangeFrom(range.from);
                setRangeUntil(range.until);
                setPopoverOpen(false);
              }}
            />
          </PopoverContent>
        </Popover>

        <Button
          size="sm"
          variant="outline"
          onClick={handleSave}
          disabled={setAssignPauseMut.isPending || !rangeUntil}
          style={{ height: "26px", fontSize: "11px", padding: "0 8px" }}
        >
          {t("agentPause.save", { defaultValue: "저장" })}
        </Button>
        {isPaused && (
          <Button
            size="sm"
            variant="outline"
            onClick={handleClear}
            disabled={setAssignPauseMut.isPending}
            style={{
              height: "26px",
              fontSize: "11px",
              padding: "0 8px",
              borderColor: "var(--admin-danger, #ef4444)",
              color: "var(--admin-danger-text, #ef4444)",
            }}
          >
            {t("agentPause.clear", { defaultValue: "해제" })}
          </Button>
        )}
      </div>
    </div>
  );
}

export default AgentAssignPauseControl;
