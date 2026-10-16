import React, { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, Zap } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { useRequestKey } from "@/hooks/useRequestKey";
import { CompetitorBattleCardModal } from "./CompetitorBattleCardModal";
import { CtiSalesCopilotWidget } from "./CtiSalesCopilotWidget";
import { AdminLeadCallControls, CallResultType } from "./AdminLeadCallControls";
import { LEAD_DRAWER_TEXT } from "@/lib/leadDrawerText";
import { CallbackScheduler } from "./CallbackScheduler";

interface AdminLeadCtiSectionProps {
  consultation: { id: string; customerName: string; phone: string };
  lead?: any;
  unmaskedPhone?: string | null;
  onUnmaskPhone?: () => Promise<{ phone: string }>;
  isManagerOverride?: boolean;
  isLockedByOther: boolean;
  isCalling: boolean;
  setIsCalling: (calling: boolean) => void;
  callSeconds: number;
  setCallSeconds: React.Dispatch<React.SetStateAction<number>>;
  callResult?: string;
  note: string;
  setNote: (note: string | ((prev: string) => string)) => void;
  onSendSms: (templateType: "quote_schedule" | "missed_call" | "showroom_link") => void;
  isSmsPending: boolean;
  onAddActivity: (params: { consultationId: string; type: "call"; note: string; metadata: any; requestId?: string }) => void;
  isAddPending: boolean;
}

export function AdminLeadCtiSection({
  consultation,
  lead,
  unmaskedPhone,
  onUnmaskPhone,
  isManagerOverride,
  isLockedByOther,
  isCalling,
  setIsCalling,
  callSeconds,
  setCallSeconds,
  callResult: propCallResult,
  note,
  setNote,
  onSendSms,
  isSmsPending,
  onAddActivity,
  isAddPending,
}: AdminLeadCtiSectionProps) {
  const { t } = useI18n();
  const [isBattleCardOpen, setIsBattleCardOpen] = useState(false);
  const [callResult, setCallResult] = useState<CallResultType>(
    (propCallResult as CallResultType) || "completed"
  );
  const { keyFor, reset: resetRequestKey } = useRequestKey();
  const prevPendingRef = useRef(isAddPending);

  useEffect(() => {
    if (prevPendingRef.current && !isAddPending) {
      resetRequestKey();
    }
    prevPendingRef.current = isAddPending;
  }, [isAddPending, resetRequestKey]);

  return (
    <section className="admin-drawer-section">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
        <h4 style={{ fontSize: "12px", fontWeight: 700, color: "var(--admin-text-main)" }}>통화·문자</h4>
        <AdminLeadCallControls
          lead={lead}
          unmaskedPhone={unmaskedPhone}
          onUnmaskPhone={onUnmaskPhone}
          isManagerOverride={isManagerOverride}
          isLockedByOther={isLockedByOther}
          isCalling={isCalling}
          setIsCalling={setIsCalling}
          callSeconds={callSeconds}
          setCallSeconds={setCallSeconds}
          setNote={setNote}
          callResult={callResult}
          setCallResult={setCallResult}
        />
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
          style={{ height: "24px", fontSize: "11px", borderColor: "var(--admin-bg)", color: "var(--admin-accent-text)", background: "var(--admin-bg)", fontWeight: 700 }}
          title={t("commTemplates.sms")}
        >
          📋 {t("commTemplates.quote", { defaultValue: "견적안내" })} {LEAD_DRAWER_TEXT.copySuffix}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => onSendSms("missed_call")}
          disabled={isSmsPending || isLockedByOther}
          style={{ height: "24px", fontSize: "11px", borderColor: "var(--admin-warning-soft)", color: "var(--admin-warning-text)", background: "var(--admin-warning-soft)", fontWeight: 700 }}
          title={t("commTemplates.sms")}
        >
          📋 {t("commTemplates.missed", { defaultValue: "부재중" })} {LEAD_DRAWER_TEXT.copySuffix}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => onSendSms("showroom_link")}
          disabled={isSmsPending || isLockedByOther}
          style={{ height: "24px", fontSize: "11px", borderColor: "var(--admin-warning-soft)", color: "var(--admin-warning-text)", background: "var(--admin-warning-soft)", fontWeight: 700 }}
          title={t("commTemplates.sms")}
        >
          📋 {LEAD_DRAWER_TEXT.showroom} {LEAD_DRAWER_TEXT.copySuffix}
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

      <CtiSalesCopilotWidget onInsertNote={(text) => setNote((p) => `${text}${p}`)} />

      <CompetitorBattleCardModal
        open={isBattleCardOpen}
        onOpenChange={setIsBattleCardOpen}
        customerName={consultation.customerName}
      />

      <CallbackScheduler consultationId={consultation.id} />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (note.trim()) {
            onAddActivity({
              consultationId: consultation.id,
              type: "call",
              note: `[${callResult}] ${note.trim()}`,
              metadata: { callResult, callSeconds },
              requestId: keyFor(note + "call"),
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
