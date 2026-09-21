import React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CheckCircle2, XCircle, Zap, Send, Copy } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";

interface CompetitorBattleCardModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerName?: string;
  onSendSmsSnippet?: (text: string) => void;
}

export function CompetitorBattleCardModal({
  open,
  onOpenChange,
  customerName = "고객",
  onSendSmsSnippet,
}: CompetitorBattleCardModalProps) {
  const configQuery = trpc.systemConfigs?.listAgentSafe?.useQuery ? trpc.systemConfigs.listAgentSafe.useQuery() : ({ data: null } as any);
  const salesCopy = (configQuery.data as any)?.find((c: any) => c.key === "salesCopy")?.valueJson;
  const comparisonData: Array<{ spec: string; coway: string; cowayWin?: boolean; competitor: string; impact: string }> =
    salesCopy?.battleCard || [];

  const shareText =
    salesCopy?.shareText ||
    `[코웨이 공식 비교] ${customerName}님, 코웨이 정수기 상세 스펙 및 혜택 안내입니다. 렌탈료는 {monthlyFee} 기준으로 이용 가능합니다.`;

  const handleCopy = () => {
    navigator.clipboard.writeText(shareText);
    toast.success("경쟁 비교 팩트 요약문이 복사되었습니다.");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="consult-dialog" style={{ maxWidth: "600px", maxHeight: "85vh", overflowY: "auto" }}>
        <DialogHeader>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "var(--admin-accent-text)" }}>
            <Zap size={18} />
            <span style={{ fontSize: "11px", fontWeight: 800, letterSpacing: "1px" }}>FACT BATTLE CARD</span>
          </div>
          <DialogTitle style={{ fontSize: "17px", fontWeight: 800, color: "var(--admin-text-main)" }}>
            코웨이 vs 시중 일반 가전 3대 팩트 비교표
          </DialogTitle>
          <DialogDescription style={{ fontSize: "12px", color: "var(--admin-text-muted)" }}>
            공인 시험 성적서 기반 객관적 스펙 비교로 고객의 고민을 해소합니다. (공정위 기준 준수)
          </DialogDescription>
        </DialogHeader>

        {comparisonData.length === 0 ? (
          <div style={{ textAlign: "center", color: "var(--admin-text-muted)", padding: "2.5rem 0", fontSize: "12px" }}>
            등록된 비교 데이터가 없습니다. (시스템 설정 &gt; 영업 문안에서 등록해 주세요)
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "10px" }}>
            {comparisonData.map((item, idx) => (
              <div
                key={idx}
                style={{
                  background: "var(--admin-bg)",
                  border: "1px solid var(--admin-card-border)",
                  borderRadius: "10px",
                  padding: "10px 12px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                  <strong style={{ fontSize: "12px", color: "var(--admin-text-main)" }}>{item.spec}</strong>
                  <span style={{ fontSize: "10px", color: "var(--admin-accent-text)", fontWeight: 700 }}>{item.impact}</span>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", fontSize: "11px" }}>
                  <div style={{ background: "var(--admin-bg)", border: "1px solid #bbf7d0", padding: "6px 8px", borderRadius: "6px" }}>
                    <div style={{ color: "var(--admin-success-text)", fontWeight: 800, display: "flex", alignItems: "center", gap: "4px" }}>
                      <CheckCircle2 size={12} /> 코웨이 제품
                    </div>
                    <div style={{ color: "var(--admin-success-text)", marginTop: "2px", fontWeight: 600 }}>{item.coway}</div>
                  </div>
                  <div style={{ background: "var(--admin-danger-soft)", border: "1px solid #fecaca", padding: "6px 8px", borderRadius: "6px" }}>
                    <div style={{ color: "var(--admin-danger-text)", fontWeight: 700, display: "flex", alignItems: "center", gap: "4px" }}>
                      <XCircle size={12} /> 시중 타사 일반형
                    </div>
                    <div style={{ color: "var(--admin-danger-text)", marginTop: "2px" }}>{item.competitor}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div
          style={{
            background: "var(--admin-bg)",
            border: "1px solid var(--admin-bg)",
            borderRadius: "8px",
            padding: "10px 12px",
            marginTop: "12px",
            fontSize: "11px",
            color: "var(--admin-accent-text)",
          }}
        >
          <strong>💡 고객 반론 대응 핵심 멘트:</strong>
          <p style={{ margin: "4px 0 0", color: "var(--admin-accent-text)", lineHeight: 1.4 }}>
            {salesCopy?.corePitch || ""}
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginTop: "12px" }}>
          <Button
            size="sm"
            variant="outline"
            onClick={handleCopy}
            style={{ fontWeight: 700, borderColor: "var(--admin-card-border)" }}
          >
            <Copy size={13} className="mr-1" /> 요약 문구 복사
          </Button>
          <Button
            size="sm"
            onClick={() => {
              if (onSendSmsSnippet) onSendSmsSnippet(shareText);
              toast.success("고객 문자 전송 큐에 등록되었습니다.");
              onOpenChange(false);
            }}
            style={{ background: "var(--admin-accent-text)", color: "#ffffff", fontWeight: 700 }}
          >
            <Send size={13} className="mr-1" /> 1-Click 문자로 발송
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
