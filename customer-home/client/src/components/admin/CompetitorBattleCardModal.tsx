import React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CheckCircle2, XCircle, Zap, Send, Copy } from "lucide-react";
import { toast } from "sonner";
import { buildCompetitorShareText } from "@/lib/competitorBattleCardCalc";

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
  const comparisonData = [
    {
      spec: "온수 최고 온도",
      coway: "100°C 초고온수 (100도 완벽 끓는물)",
      cowayWin: true,
      competitor: "85°C ~ 90°C (일반 온수/미지근함)",
      impact: "컵라면, 분유, 깊은 차 우림 완벽 지원",
    },
    {
      spec: "필터 살균 기술",
      coway: "6단계 나노트랩 + 바이러스 99.99% 제거",
      cowayWin: true,
      competitor: "기본 카본/중공사막 (미세 중금속 한계)",
      impact: "노로바이러스·중금속 100% 안심 차단",
    },
    {
      spec: "제품 가로폭 (슬림)",
      coway: "초슬림 18.0cm (스마트폰 크기)",
      cowayWin: true,
      competitor: "22.0cm ~ 26.0cm (조리대 공간 차지)",
      impact: "좁은 주방 조리대에도 도마 옆 쏙 여유",
    },
    {
      spec: "제휴카드 실납부",
      coway: "월 13,900원 (하루 약 463원)",
      cowayWin: true,
      competitor: "월 2~3만원대 (제휴 조건 복잡)",
      impact: "하루 커피 1/8잔 가격으로 부담 제로",
    },
  ];

  const shareText = buildCompetitorShareText(customerName);

  const handleCopy = () => {
    navigator.clipboard.writeText(shareText);
    toast.success("경쟁 비교 팩트 요약문이 복사되었습니다.");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="consult-dialog" style={{ maxWidth: "600px", maxHeight: "85vh", overflowY: "auto" }}>
        <DialogHeader>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#0284c7" }}>
            <Zap size={18} />
            <span style={{ fontSize: "11px", fontWeight: 800, letterSpacing: "1px" }}>FACT BATTLE CARD</span>
          </div>
          <DialogTitle style={{ fontSize: "17px", fontWeight: 800, color: "#1f2937" }}>
            코웨이 vs 시중 일반 가전 3대 팩트 비교표
          </DialogTitle>
          <DialogDescription style={{ fontSize: "12px", color: "#6b7280" }}>
            공인 시험 성적서 기반 객관적 스펙 비교로 고객의 고민을 1초 만에 해소합니다. (공정위 기준 준수)
          </DialogDescription>
        </DialogHeader>

        <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "10px" }}>
          {comparisonData.map((item, idx) => (
            <div
              key={idx}
              style={{
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: "10px",
                padding: "10px 12px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                <strong style={{ fontSize: "12px", color: "#334155" }}>{item.spec}</strong>
                <span style={{ fontSize: "10px", color: "#0284c7", fontWeight: 700 }}>{item.impact}</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", fontSize: "11px" }}>
                <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", padding: "6px 8px", borderRadius: "6px" }}>
                  <div style={{ color: "#15803d", fontWeight: 800, display: "flex", alignItems: "center", gap: "4px" }}>
                    <CheckCircle2 size={12} /> 코웨이 아이콘2
                  </div>
                  <div style={{ color: "#166534", marginTop: "2px", fontWeight: 600 }}>{item.coway}</div>
                </div>
                <div style={{ background: "#fef2f2", border: "1px solid #fecaca", padding: "6px 8px", borderRadius: "6px" }}>
                  <div style={{ color: "#b91c1c", fontWeight: 700, display: "flex", alignItems: "center", gap: "4px" }}>
                    <XCircle size={12} /> 시중 타사 일반형
                  </div>
                  <div style={{ color: "#7f1d1d", marginTop: "2px" }}>{item.competitor}</div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div
          style={{
            background: "#eff6ff",
            border: "1px solid #bfdbfe",
            borderRadius: "8px",
            padding: "10px 12px",
            marginTop: "12px",
            fontSize: "11px",
            color: "#1e40af",
          }}
        >
          <strong>💡 고객 반론 대응 핵심 멘트:</strong>
          <p style={{ margin: "4px 0 0", color: "#1e3a8a", lineHeight: 1.4 }}>
            "고객님, 시중 일반 정수기는 온수가 85도라 라면 끓일 때 따로 주전자를 써야 하지만, 코웨이는 100도 초고온수가 바로 나와 삶의 질이 달라집니다."
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginTop: "12px" }}>
          <Button
            size="sm"
            variant="outline"
            onClick={handleCopy}
            style={{ fontWeight: 700, borderColor: "#cbd5e1" }}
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
            style={{ background: "#0284c7", color: "#ffffff", fontWeight: 700 }}
          >
            <Send size={13} className="mr-1" /> 1-Click 문자로 발송
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
