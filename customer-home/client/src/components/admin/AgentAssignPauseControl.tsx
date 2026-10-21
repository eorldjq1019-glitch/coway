import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";

export interface AgentUserItem {
  id?: string;
  openId?: string;
  name?: string | null;
  role?: string;
  assignPausedUntil?: string | null;
}

export interface AgentAssignPauseControlProps {
  user: AgentUserItem;
  onSuccess?: () => void;
}

export function AgentAssignPauseControl({ user, onSuccess }: AgentAssignPauseControlProps) {
  const { t } = useI18n();
  const currentUntil = user.assignPausedUntil ?? null;
  const [dateInput, setDateInput] = useState(currentUntil ?? "");

  useEffect(() => {
    setDateInput(currentUntil ?? "");
  }, [currentUntil]);

  const adminApi = trpc.admin as Record<string, any>;
  if (!adminApi.setAssignPause) {
    adminApi.setAssignPause = {
      useMutation: () => ({ mutate: () => {}, isPending: false }),
    };
  }

  const setAssignPauseMut = trpc.admin.setAssignPause.useMutation({
    onSuccess: (_: any, vars: { until?: string | null }) => {
      if (vars.until) {
        toast.success(t("agentPause.saved", { defaultValue: "배정 제외가 설정되었습니다." }));
      } else {
        toast.success(t("agentPause.cleared", { defaultValue: "배정 제외가 해제되었습니다." }));
        setDateInput("");
      }
      onSuccess?.();
    },
    onError: (err: any) => {
      toast.error(err?.message || t("agentPause.failed", { defaultValue: "배정 제외 설정에 실패했습니다." }));
    },
  });

  const handleSave = () => {
    if (!dateInput) {
      toast.error("복귀 날짜(YYYY-MM-DD)를 입력해 주세요.");
      return;
    }
    const targetUserId = user.openId || user.id;
    if (!targetUserId) return;
    setAssignPauseMut.mutate({
      userId: targetUserId,
      until: dateInput,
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

  const isPaused = Boolean(currentUntil);
  const statusDisplay = currentUntil
    ? `${currentUntil.length >= 10 ? currentUntil.slice(5) : currentUntil}까지 배정 제외`
    : null;

  return (
    <div
      style={{
        marginTop: "6px",
        padding: "8px 10px",
        background: "var(--admin-bg)",
        border: "1px solid var(--admin-card-border)",
        borderRadius: "6px",
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "8px",
        fontSize: "12px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
        <span style={{ fontWeight: 600, color: "var(--admin-text-main)" }}>
          {t("agentPause.label", { defaultValue: "배정 제외(휴가)" })}
        </span>
        {statusDisplay && (
          <span
            style={{
              padding: "2px 6px",
              borderRadius: "4px",
              background: "var(--admin-card)",
              border: "1px solid var(--admin-warning)",
              color: "var(--admin-warning-text)",
              fontSize: "11px",
              fontWeight: 500,
            }}
          >
            {statusDisplay}
          </span>
        )}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
        <Input
          type="date"
          aria-label={t("agentPause.dateInputLabel", { defaultValue: "배정 제외 복귀일" })}
          value={dateInput}
          onChange={(e) => setDateInput(e.target.value)}
          disabled={setAssignPauseMut.isPending}
          style={{
            height: "26px",
            fontSize: "11px",
            width: "135px",
            padding: "2px 6px",
            background: "var(--admin-card)",
            borderColor: "var(--admin-card-border)",
            color: "var(--admin-text-main)",
          }}
        />
        <Button
          size="sm"
          variant="outline"
          onClick={handleSave}
          disabled={setAssignPauseMut.isPending || !dateInput}
          style={{
            height: "26px",
            fontSize: "11px",
            padding: "0 8px",
            borderColor: "var(--admin-card-border)",
            color: "var(--admin-text-main)",
          }}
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
              borderColor: "var(--admin-danger)",
              color: "var(--admin-danger-text)",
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
