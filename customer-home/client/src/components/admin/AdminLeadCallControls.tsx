import React, { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Play, StopCircle } from "lucide-react";
import { toast } from "sonner";
import { canMakePhoneCall } from "@/lib/contactGuard";

export type CallResultType = "completed" | "no_answer" | "callback" | "rejected";

export const CALL_RESULT_OPTIONS: Array<{ value: CallResultType; label: string }> = [
  { value: "completed", label: "연결됨" },
  { value: "no_answer", label: "부재중" },
  { value: "callback", label: "재통화 요청" },
  { value: "rejected", label: "거절" },
];

export interface AdminLeadCallControlsProps {
  lead?: any;
  unmaskedPhone?: string | null;
  /** adminOps.unmaskConsultationPhone 호출 핸들러 */
  onUnmaskPhone?: () => Promise<{ phone: string }>;
  isManagerOverride?: boolean;
  isLockedByOther: boolean;
  isCalling: boolean;
  setIsCalling: (calling: boolean) => void;
  callSeconds: number;
  setCallSeconds: React.Dispatch<React.SetStateAction<number>>;
  setNote: (note: string | ((prev: string) => string)) => void;
  callResult: CallResultType;
  setCallResult: (res: CallResultType) => void;
}

export function AdminLeadCallControls({
  lead,
  unmaskedPhone,
  onUnmaskPhone,
  isManagerOverride,
  isLockedByOther,
  isCalling,
  setIsCalling,
  callSeconds,
  setCallSeconds,
  setNote,
  callResult,
  setCallResult,
}: AdminLeadCallControlsProps) {
  useEffect(() => {
    let timer: any = null;
    if (isCalling) {
      timer = setInterval(() => {
        setCallSeconds((s) => s + 1);
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isCalling, setCallSeconds]);

  const formatTimer = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;

  const handleStartCall = async () => {
    const guard = canMakePhoneCall(lead?.contactPreference, { isManagerOverride });
    if (!guard.allowed) {
      toast.error(guard.reason);
      return;
    }

    try {
      let targetPhone = unmaskedPhone;
      if (!targetPhone && onUnmaskPhone) {
        const res = await onUnmaskPhone();
        targetPhone = res.phone;
      }
      if (!targetPhone || targetPhone.includes("*") || targetPhone.replace(/\D/g, "").length < 9) {
        toast.error("전화번호를 표시할 수 없어 전화를 걸 수 없습니다");
        return;
      }
      const rawNumber = targetPhone.replace(/\D/g, "");

      window.location.href = `tel:${rawNumber}`;
      setCallSeconds(0);
      setIsCalling(true);
      toast.info("통화 시작");
    } catch (err: any) {
      toast.error(err?.message || "전화 연결 실패");
    }
  };

  const handleStopCall = () => {
    setIsCalling(false);
    const mmss = formatTimer(callSeconds);
    setNote((p) => `[통화 ${mmss}] ${p}`);
  };

  return (
    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
      <select
        value={callResult}
        onChange={(e) => setCallResult(e.target.value as CallResultType)}
        disabled={isLockedByOther}
        style={{
          padding: "2px 6px",
          borderRadius: "6px",
          border: "1px solid var(--admin-card-border)",
          fontSize: "11px",
          background: "var(--admin-card)",
          color: "var(--admin-text-main)",
          height: "26px",
          fontWeight: 600,
        }}
      >
        {CALL_RESULT_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>

      {!isCalling ? (
        <Button
          size="sm"
          variant="outline"
          onClick={handleStartCall}
          disabled={isLockedByOther}
          style={{
            height: "26px",
            fontSize: "11px",
            borderColor: "var(--admin-success)",
            color: "var(--admin-success-text)",
            background: "var(--admin-card)",
            fontWeight: 700,
          }}
        >
          <Play size={11} className="mr-1" /> 통화 시작
        </Button>
      ) : (
        <Button
          size="sm"
          variant="destructive"
          onClick={handleStopCall}
          style={{ height: "26px", fontSize: "11px", fontWeight: 700 }}
        >
          <StopCircle size={11} className="mr-1" /> 통화 종료 ({formatTimer(callSeconds)})
        </Button>
      )}
    </div>
  );
}
