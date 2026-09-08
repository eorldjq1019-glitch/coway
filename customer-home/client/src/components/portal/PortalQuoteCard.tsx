import React, { useState } from "react";
import { FileText, CheckCircle2, Download, AlertTriangle, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { renderQuoteToPng } from "@/lib/quoteImage";
import { formatMonthlyOrInquiry } from "@/lib/priceLabel";
import { toast } from "sonner";

interface Props {
  consultationId: string;
  portalToken?: string;
  quote?: any;
  onQuoteAccepted?: () => void;
}

export function PortalQuoteCard({ consultationId, portalToken, quote, onQuoteAccepted }: Props) {
  const [accepted, setAccepted] = useState(false);
  const recordEventMut = trpc.consultationPortal.recordEvent.useMutation();

  if (!quote) {
    return (
      <div className="border rounded-xl p-4 bg-card text-center text-xs text-muted-foreground">
        등록된 최신 견적서가 없습니다.
      </div>
    );
  }

  const isExpired = quote.validUntil && new Date() > new Date(quote.validUntil);
  const monthlyFee = quote.result?.monthlyFee || quote.monthlyFee || 0;
  const afterCard = quote.result?.monthlyAfterCard || quote.monthlyAfterCard || 0;

  const handleAcceptQuote = async () => {
    try {
      if (portalToken) {
        await recordEventMut.mutateAsync({
          token: portalToken,
          eventType: "quote_accepted",
        });
      }
      setAccepted(true);
      toast.success("견적 수락이 완료되었습니다. 담당 플래너가 신속히 연락드립니다.");
      onQuoteAccepted?.();
    } catch {
      toast.error("견적 진행 처리에 실패했습니다.");
    }
  };

  const handleDownloadPng = async () => {
    try {
      const url = await renderQuoteToPng({
        customerName: quote.customerName || "고객",
        productName: quote.productName || "코웨이 렌탈 맞춤 상품",
        monthlyFee,
        afterCardMonthly: afterCard,
        term: quote.term || 60,
        careType: quote.careType || "visit",
        validUntil: quote.validUntil,
      });
      if (url) {
        const a = document.createElement("a");
        a.href = url;
        a.download = `coway_quote_${consultationId}.png`;
        a.click();
        toast.success("견적서를 저장했습니다.");
      }
    } catch {
      toast.error("견적서 이미지 생성 실패");
    }
  };

  return (
    <div className="border rounded-xl p-4 bg-card space-y-3.5 text-xs">
      <div className="flex items-center justify-between border-b pb-2">
        <div className="flex items-center gap-1.5 font-bold text-sm text-foreground">
          <FileText className="w-4 h-4 text-primary" />
          <span>맞춤 전자 견적서 #{quote.quoteNumber || 1}</span>
        </div>
        <Button size="sm" variant="outline" onClick={handleDownloadPng} className="h-7 text-xs gap-1">
          <Download className="w-3.5 h-3.5" /> 견적서 저장
        </Button>
      </div>

      {/* 견적 핵심 정보 */}
      <div className="space-y-1.5 bg-muted/30 p-3 rounded-lg border">
        <div className="flex justify-between">
          <span className="text-muted-foreground">선택 상품</span>
          <span className="font-semibold text-foreground">{quote.productName || "렌탈 제품"}</span>
        </div>
        {quote.term ? (
          <div className="flex justify-between">
            <span className="text-muted-foreground">약정 조건</span>
            <span className="font-medium text-foreground">
              {quote.term}개월 / {quote.careType === "visit" ? "방문관리" : "셀프관리"}
            </span>
          </div>
        ) : null}
        <div className="flex justify-between items-baseline pt-2 border-t font-bold">
          <span className="text-foreground">정규 월 렌탈료</span>
          <span className="text-foreground font-mono text-sm">{formatMonthlyOrInquiry(monthlyFee)}</span>
        </div>
        <div className="flex justify-between items-baseline text-primary font-bold">
          <span>제휴카드 최대 청구할인 시</span>
          <span className="font-mono text-base">
            {afterCard > 0 ? `월 ${afterCard.toLocaleString()}원~` : "상담 시 안내"}
          </span>
        </div>
      </div>

      {/* 유효기간 안내 */}
      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <Clock className="w-3.5 h-3.5 text-muted-foreground" />
        <span>유효기간: {quote.validUntil ? new Date(quote.validUntil).toLocaleDateString("ko-KR") : "14일간 유효"}</span>
      </div>

      {/* 액션 버튼 */}
      {isExpired ? (
        <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg flex items-center justify-between">
          <span className="text-amber-700 flex items-center gap-1 font-medium text-xs">
            <AlertTriangle className="w-3.5 h-3.5" /> 견적 유효기간이 지났습니다.
          </span>
          <Button size="sm" variant="outline" onClick={() => toast.info("담당 플래너에게 재견적이 요청되었습니다.")} className="h-7 text-xs">
            상담원에게 재견적 요청
          </Button>
        </div>
      ) : accepted ? (
        <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-emerald-700 font-bold flex items-center justify-center gap-1.5 text-xs">
          <CheckCircle2 className="w-4 h-4" /> 견적 승인 완료 (플래너 접수 중)
        </div>
      ) : (
        <Button onClick={handleAcceptQuote} disabled={recordEventMut.isPending} className="w-full h-9 font-bold text-xs gap-1.5">
          <CheckCircle2 className="w-4 h-4" /> 이 견적으로 진행하기
        </Button>
      )}
    </div>
  );
}
export default PortalQuoteCard;
