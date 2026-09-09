import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Play, Send, StopCircle, Zap } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/useI18n";
import { CompetitorBattleCardModal } from "./CompetitorBattleCardModal";
import { CtiSalesCopilotWidget } from "./CtiSalesCopilotWidget";

interface AdminLeadCtiSectionProps {
  consultation: { id: string; customerName: string; phone: string };
  isLockedByOther: boolean;
  isCalling: boolean;
  setIsCalling: (calling: boolean) => void;
  callSeconds: number;
  setCallSeconds: (seconds: number) => void;
  callResult: string;
  note: string;
  setNote: (note: string | ((prev: string) => string)) => void;
  onSendSms: (templateType: "quote_schedule" | "missed_call" | "showroom_link") => void;
  isSmsPending: boolean;
  onAddActivity: (params: { consultationId: string; type: "call"; note: string; metadata: any }) => void;
  isAddPending: boolean;
}

export function AdminLeadCtiSection({
  consultation,
  isLockedByOther,
  isCalling,
  setIsCalling,
  callSeconds,
  setCallSeconds,
  callResult,
  note,
  setNote,
  onSendSms,
  isSmsPending,
  onAddActivity,
  isAddPending,
}: AdminLeadCtiSectionProps) {
  const { t } = useI18n();
  const [isBattleCardOpen, setIsBattleCardOpen] = useState(false);

  const formatTimer = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;

  return (
    <section className="admin-drawer-section">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
        <h4 style={{ fontSize: "12px", fontWeight: 700, color: "var(--admin-text-main)" }}>CTI 통화 & 세일즈 코파일럿</h4>
        {!isCalling ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setIsCalling(true);
              setCallSeconds(0);
              toast.info("CTI 통화 시작");
            }}
            disabled={isLockedByOther}
            style={{ height: "26px", fontSize: "11px", borderColor: "var(--admin-success)", color: "var(--admin-success)", background: "var(--admin-card)", fontWeight: 700 }}
          >
            <Play size={11} className="mr-1" /> 통화 시작
          </Button>
        ) : (
          <Button
            size="sm"
            variant="destructive"
            onClick={() => {
              setIsCalling(false);
              setNote((p) => `[통화시간 ${formatTimer(callSeconds)}] ${p}`);
            }}
            style={{ height: "26px", fontSize: "11px", background: "var(--admin-danger)", color: "#ffffff", fontWeight: 700 }}
          >
            <StopCircle size={11} className="mr-1" /> 통화 종료 ({formatTimer(callSeconds)})
          </Button>
        )}
      </div>

      <div style={{ display: "flex", gap: "5px", marginBottom: "8px", flexWrap: "wrap", alignItems: "center" }}>
        <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--admin-text-main)" }}>
          💬 {t("commTemplates.sms")}:
        </span>
        <Button
          size="sm"
          variant="outline"
          onClick={() => onSendSms("quote_schedule")}
          disabled={isSmsPending || isLockedByOther}
          style={{ height: "24px", fontSize: "10px", borderColor: "var(--admin-bg)", color: "var(--admin-accent-text)", background: "var(--admin-bg)", fontWeight: 700 }}
          title={t("commTemplates.sms")}
        >
          📅 {t("commTemplates.quote", { defaultValue: "견적안내" })}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => onSendSms("missed_call")}
          disabled={isSmsPending || isLockedByOther}
          style={{ height: "24px", fontSize: "10px", borderColor: "var(--admin-warning-soft)", color: "var(--admin-warning-text)", background: "var(--admin-warning-soft)", fontWeight: 700 }}
          title={t("commTemplates.sms")}
        >
          📞 {t("commTemplates.missed", { defaultValue: "부재중" })}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => onSendSms("showroom_link")}
          disabled={isSmsPending || isLockedByOther}
          style={{ height: "24px", fontSize: "10px", borderColor: "var(--admin-warning-soft)", color: "var(--admin-warning-text)", background: "var(--admin-warning-soft)", fontWeight: 700 }}
          title={t("commTemplates.sms")}
        >
          📱 3D쇼룸
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setIsBattleCardOpen(true)}
          style={{ height: "24px", fontSize: "10px", borderColor: "var(--admin-success-soft)", color: "var(--admin-success-text)", background: "var(--admin-bg)", fontWeight: 800 }}
        >
          <Zap size={11} className="mr-1" /> 팩트 배틀카드
        </Button>
      </div>

      {/* AI 실시간 반론 극복 코파일럿 치트시트 */}
      <CtiSalesCopilotWidget onInsertNote={(text) => setNote((p) => `${text}${p}`)} />

      {/* 타사 팩트 비교 배틀카드 모달 (공정위 준수) */}
      <CompetitorBattleCardModal
        open={isBattleCardOpen}
        onOpenChange={setIsBattleCardOpen}
        customerName={consultation.customerName}
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (note.trim()) {
            onAddActivity({
              consultationId: consultation.id,
              type: "call",
              note: `[${callResult}] ${note.trim()}`,
              metadata: { callResult, callSeconds },
            });
          }
        }}
        style={{ display: "flex", gap: "6px" }}
      >
        <Input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="통화 요약 메모..."
          disabled={isLockedByOther}
        />
        <Button type="submit" size="sm" disabled={!note.trim() || isAddPending || isLockedByOther}>
          <Send size={13} className="mr-1" /> 저장
        </Button>
      </form>
    </section>
  );
}
