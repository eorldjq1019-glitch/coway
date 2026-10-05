import React, { useState } from "react";
import { CheckCircle2, Circle, Sparkles, Bell, Volume2, UserCheck, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useNewLeadAlert } from "@/hooks/useNewLeadAlert";

export interface OnboardingChecklistProps {
  onCompleted?: () => void;
}

export function OnboardingChecklist({ onCompleted }: OnboardingChecklistProps) {
  const meQuery = trpc.admin.me.useQuery();
  const utils = trpc.useContext();
  const { soundEnabled, setSoundEnabled, requestNotificationPermission } = useNewLeadAlert();

  const [notifGranted, setNotifGranted] = useState(
    () => typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted"
  );
  const [dutySet, setDutySet] = useState(false);

  const doneMutation = trpc.admin.setOnboardingDone.useMutation({
    onSuccess: () => {
      toast.success("신규 운영자 온보딩이 완료되었습니다. 환영합니다!");
      utils.admin.me.invalidate();
      onCompleted?.();
    },
    onError: (err) => {
      toast.error(err.message || "온보딩 상태 저장에 실패했습니다.");
    },
  });

  const step1 = Boolean(meQuery.data?.name);
  const step2 = notifGranted;
  const step3 = soundEnabled;
  const step4 = dutySet;

  const completedCount = [step1, step2, step3, step4].filter(Boolean).length;
  const allDone = completedCount === 4;

  const handleRequestNotif = async () => {
    const res = await requestNotificationPermission();
    if (res === "granted") setNotifGranted(true);
  };

  return (
    <aside
      style={{
        background: "var(--admin-card)",
        border: "1px solid var(--admin-card-border)",
        borderRadius: "10px",
        padding: "16px 20px",
        marginBottom: "16px",
        color: "var(--admin-text-main)",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Sparkles size={18} color="var(--admin-success)" />
          <strong style={{ fontSize: "14px" }}>신규 운영자 온보딩 체크리스트 ({completedCount}/4)</strong>
        </div>
        <span style={{ fontSize: "12px", color: "var(--admin-text-muted)" }}>
          설정을 완료해야 정상 운영 업무를 시작할 수 있습니다.
        </span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "10px", marginBottom: "14px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", background: "var(--admin-bg)", padding: "8px 12px", borderRadius: "6px" }}>
          {step1 ? <CheckCircle2 size={16} color="var(--admin-success)" /> : <Circle size={16} color="var(--admin-text-muted)" />}
          <span style={{ fontSize: "12px" }}>프로필 등록 ({meQuery.data?.name || "미등록"})</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "var(--admin-bg)", padding: "8px 12px", borderRadius: "6px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            {step2 ? <CheckCircle2 size={16} color="var(--admin-success)" /> : <Bell size={16} color="var(--admin-warning)" />}
            <span style={{ fontSize: "12px" }}>브라우저 알림</span>
          </div>
          {!step2 && (
            <button type="button" onClick={handleRequestNotif} style={{ background: "var(--admin-success)", border: "none", color: "var(--admin-on-accent)", fontSize: "10px", padding: "2px 6px", borderRadius: "4px", cursor: "pointer" }}>
              허용
            </button>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "var(--admin-bg)", padding: "8px 12px", borderRadius: "6px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            {step3 ? <CheckCircle2 size={16} color="var(--admin-success)" /> : <Volume2 size={16} color="var(--admin-warning)" />}
            <span style={{ fontSize: "12px" }}>신규 리드 알림음</span>
          </div>
          {!step3 && (
            <button type="button" onClick={() => setSoundEnabled(true)} style={{ background: "var(--admin-success)", border: "none", color: "var(--admin-on-accent)", fontSize: "10px", padding: "2px 6px", borderRadius: "4px", cursor: "pointer" }}>
              활성
            </button>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "var(--admin-bg)", padding: "8px 12px", borderRadius: "6px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            {step4 ? <CheckCircle2 size={16} color="var(--admin-success)" /> : <UserCheck size={16} color="var(--admin-warning)" />}
            <span style={{ fontSize: "12px" }}>출근 상태 등록</span>
          </div>
          {!step4 && (
            <button type="button" onClick={() => setDutySet(true)} style={{ background: "var(--admin-success)", border: "none", color: "var(--admin-on-accent)", fontSize: "10px", padding: "2px 6px", borderRadius: "4px", cursor: "pointer" }}>
              출근확인
            </button>
          )}
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <Button
          size="sm"
          disabled={!allDone || doneMutation.isPending}
          onClick={() => doneMutation.mutate()}
          style={{ background: allDone ? "var(--admin-success)" : "var(--admin-card-border)", color: allDone ? "var(--admin-on-accent)" : "var(--admin-text-muted)", fontWeight: 700 }}
        >
          <ShieldCheck size={14} className="mr-1" /> 온보딩 완료하고 업무 시작
        </Button>
      </div>
    </aside>
  );
}
