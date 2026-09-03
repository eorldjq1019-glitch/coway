import React, { useState } from "react";
import { Calculator, Save, Download, AlertTriangle } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { computeRentalQuote } from "../../../../shared/rentalQuote";
import { renderQuoteToPng } from "@/lib/quoteImage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import type { TermMonths, CareType } from "../../../../shared/pricing";

interface Props {
  lead: any;
  onQuoteSaved?: () => void;
}

export function LeadQuoteSimulator({ lead, onQuoteSaved }: Props) {
  const { data: rules } = trpc.pricingRules.get.useQuery();
  const saveQuoteMutation = trpc.adminQuotes.save.useMutation();

  const [term, setTerm] = useState<TermMonths>(60);
  const [careType, setCareType] = useState<CareType>("visit");
  const [cardIssuer, setCardIssuer] = useState<string>("");
  const [cardTier, setCardTier] = useState<number>(300000);
  const [isBusiness, setIsBusiness] = useState<boolean>(false);
  const [hasManualDiscount, setHasManualDiscount] = useState<boolean>(false);
  const [manualKind, setManualKind] = useState<"tradeIn" | "rerent">("tradeIn");
  const [manualAmount, setManualAmount] = useState<number>(10000);
  const [manualMonths, setManualMonths] = useState<number>(12);
  const [manualNote, setManualNote] = useState<string>("");

  const maxDiscountAllowed = rules?.manualDiscountMax ?? 15000;
  const isOverMax = manualAmount > maxDiscountAllowed;

  const quote = computeRentalQuote({
    term,
    careType,
    cardIssuer: cardIssuer || undefined,
    cardTier: cardIssuer ? cardTier : undefined,
    rules,
    isBusiness,
    manualDiscount: hasManualDiscount
      ? { kind: manualKind, monthlyAmount: manualAmount, months: manualMonths, note: manualNote }
      : undefined,
  });

  const handleSave = async () => {
    if (hasManualDiscount && !manualNote.trim()) {
      toast.error("수동 할인 사유를 입력해주세요.");
      return;
    }
    if (hasManualDiscount && isOverMax) {
      toast.error(`수동 할인은 최대 ${maxDiscountAllowed.toLocaleString()}원까지만 가능합니다.`);
      return;
    }

    try {
      await saveQuoteMutation.mutateAsync({
        consultationId: lead.id,
        productId: lead.productId || "p-icon",
        term,
        careType,
        cardIssuer: cardIssuer || undefined,
        cardTier: cardIssuer ? cardTier : undefined,
        isBusiness,
        manualDiscount: hasManualDiscount
          ? { kind: manualKind, monthlyAmount: manualAmount, months: manualMonths, note: manualNote }
          : undefined,
      });
      toast.success("견적이 저장되고 고객 포털에 게시되었습니다.");
      onQuoteSaved?.();
    } catch (err: any) {
      toast.error(err.message || "견적 저장에 실패했습니다.");
    }
  };

  const handleDownloadPng = async () => {
    try {
      const url = await renderQuoteToPng({
        customerName: lead.customerName || "고객",
        productName: lead.productName || "코웨이 맞춤 렌탈 제품",
        monthlyFee: quote?.monthlyFee || 0,
        afterCardMonthly: quote?.monthlyAfterCard || 0,
        term,
        careType,
        agentName: "담당 플래너",
        validUntil: new Date(Date.now() + 14 * 86400000).toISOString(),
      });
      if (url) {
        const a = document.createElement("a");
        a.href = url;
        a.download = `coway_quote_${lead.id}_${Date.now()}.png`;
        a.click();
        toast.success("견적서 이미지를 다운로드했습니다.");
      }
    } catch (err: any) {
      toast.error(err.message || "이미지 생성 실패");
    }
  };

  return (
    <div className="space-y-4 text-xs p-4 bg-background border rounded-lg">
      <div className="flex items-center justify-between border-b pb-2">
        <h4 className="font-bold text-sm flex items-center gap-1.5">
          <Calculator className="w-4 h-4 text-primary" /> 상담원 견적 시뮬레이터
        </h4>
        <div className="flex gap-1.5">
          <Button size="sm" variant="outline" onClick={handleDownloadPng} className="h-7 text-xs gap-1">
            <Download className="w-3.5 h-3.5" /> 견적서 이미지
          </Button>
          <Button size="sm" onClick={handleSave} disabled={saveQuoteMutation.isPending} className="h-7 text-xs gap-1">
            <Save className="w-3.5 h-3.5" /> 견적 확정 저장
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label className="text-[11px]">약정 기간</Label>
          <div className="flex gap-1 mt-1">
            {[36, 60, 72, 84].map((t) => (
              <Button
                key={t}
                size="sm"
                variant={term === t ? "default" : "outline"}
                onClick={() => setTerm(t as TermMonths)}
                className="h-7 px-2 text-[11px]"
              >
                {t}개월
              </Button>
            ))}
          </div>
        </div>

        <div>
          <Label className="text-[11px]">관리 방식</Label>
          <div className="flex gap-1 mt-1">
            <Button size="sm" variant={careType === "visit" ? "default" : "outline"} onClick={() => setCareType("visit")} className="h-7 text-[11px]">방문관리</Button>
            <Button size="sm" variant={careType === "self" ? "default" : "outline"} onClick={() => setCareType("self")} className="h-7 text-[11px]">셀프관리</Button>
          </div>
        </div>
      </div>

      <div className="border rounded-md p-3 bg-muted/20 space-y-2">
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
            <input type="checkbox" checked={hasManualDiscount} onChange={(e) => setHasManualDiscount(e.target.checked)} className="rounded" />
            수동 할인 적용 (타사보상 / 재렌탈)
          </label>
          {isOverMax && (
            <span className="text-amber-600 flex items-center gap-1 text-[10px]">
              <AlertTriangle className="w-3 h-3" /> 팀장 승인 필요 (월 {maxDiscountAllowed.toLocaleString()}원 초과)
            </span>
          )}
        </div>

        {hasManualDiscount && (
          <div className="grid grid-cols-3 gap-2 pt-1">
            <div>
              <Label className="text-[10px]">할인 유형</Label>
              <select value={manualKind} onChange={(e) => setManualKind(e.target.value as any)} className="h-7 text-xs border rounded w-full bg-background mt-1">
                <option value="tradeIn">타사보상</option>
                <option value="rerent">재렌탈(재계약)</option>
              </select>
            </div>
            <div>
              <Label className="text-[10px]">월 할인액 (원)</Label>
              <Input type="number" value={manualAmount} onChange={(e) => setManualAmount(parseInt(e.target.value, 10) || 0)} className="h-7 text-xs mt-1" />
            </div>
            <div>
              <Label className="text-[10px]">할인 개월 수</Label>
              <Input type="number" value={manualMonths} onChange={(e) => setManualMonths(parseInt(e.target.value, 10) || 0)} className="h-7 text-xs mt-1" />
            </div>
            <div className="col-span-3">
              <Label className="text-[10px]">적용 사유 (필수)</Label>
              <Input placeholder="예: 타사 브랜드 정수기 반납 확인 및 계약 연계" value={manualNote} onChange={(e) => setManualNote(e.target.value)} className="h-7 text-xs mt-1" />
            </div>
          </div>
        )}
      </div>

      <div className="p-3 bg-primary/10 rounded-md border border-primary/20 flex justify-between items-center">
        <div>
          <span className="text-muted-foreground block text-[11px]">재계산 월 렌탈료</span>
          <span className="text-base font-bold font-mono text-foreground">월 {quote?.monthlyFee.toLocaleString()}원</span>
        </div>
        <div className="text-right">
          <span className="text-muted-foreground block text-[11px]">제휴카드 할인 적용 후</span>
          <span className="text-base font-bold font-mono text-primary">월 {quote?.monthlyAfterCard.toLocaleString()}원</span>
        </div>
      </div>
    </div>
  );
}
export default LeadQuoteSimulator;
