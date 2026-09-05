import React, { useState } from "react";
import { useI18n } from "@/lib/i18n/useI18n";
import { AlertCircle, HelpCircle } from "lucide-react";
import { Label } from "@/components/ui/label";
import { computeRentalQuote } from "../../../../shared/rentalQuote";

interface Props {
  termMonths?: number;
  monthlyFee?: number;
  category?: string;
  waivedRegistrationFee?: number;
  quoteSnapshot?: any;
}

export function calculateRentalPenalty(
  quote: { penaltyAt?: (months: number) => number } | null | undefined,
  usedMonths: number,
  termMonths: number,
  waivedRegistrationFee: number
): { rentalPenalty: number; registrationRecovery: number; totalEstimatedPenalty: number } | null {
  if (!quote?.penaltyAt) return null;
  const remainingMonths = Math.max(0, termMonths - usedMonths);
  const rentalPenalty = quote.penaltyAt(usedMonths);
  const registrationRecovery = Math.round(
    waivedRegistrationFee * (remainingMonths / termMonths)
  );
  return { rentalPenalty, registrationRecovery, totalEstimatedPenalty: rentalPenalty + registrationRecovery };
}

export function PortalPenaltyCalculator({
  termMonths = 60,
  monthlyFee = 33900,
  category = "purifier",
  waivedRegistrationFee = 100000,
  quoteSnapshot,
}: Props) {
  const { t } = useI18n();
  const [usedMonths, setUsedMonths] = useState<number>(12);

  // shared/rentalQuote.ts의 표준 산식 및 penaltyAt 사용
  const quote = computeRentalQuote({
    priceTable: {
      cells: {
        [`general:${termMonths}:self`]: { monthlyFee },
      },
    } as any,
    term: termMonths as any,
    careType: "self",
  });

  const remainingMonths = Math.max(0, termMonths - usedMonths);
  const penalty = calculateRentalPenalty(quote, usedMonths, termMonths, waivedRegistrationFee);

  if (!penalty) {
    return (
      <div className="border rounded-xl p-4 bg-card text-xs text-muted-foreground text-center">
        {t("portal.penaltyNeedsQuote", { defaultValue: "위약금 계산을 위해 견적 데이터가 필요합니다." })}
      </div>
    );
  }

  const { rentalPenalty, registrationRecovery, totalEstimatedPenalty } = penalty;

  return (
    <div className="border rounded-xl p-4 bg-card space-y-4 text-xs">
      <div className="flex items-center justify-between border-b pb-2">
        <h4 className="font-bold text-sm text-foreground flex items-center gap-1.5">
          <HelpCircle className="w-4 h-4 text-primary" /> 중도 해지 위약금 자가 진단
        </h4>
        <span className="text-[11px] text-muted-foreground">약정 {termMonths}개월 기준</span>
      </div>

      {/* 사용 개월 수 슬라이더 */}
      <div className="space-y-2">
        <div className="flex justify-between items-center">
          <Label className="text-xs">실사용 기간</Label>
          <span className="font-bold text-primary font-mono text-sm">
            {usedMonths}개월 (잔여 {remainingMonths}개월)
          </span>
        </div>
        <input
          type="range"
          min={1}
          max={termMonths}
          value={usedMonths}
          onChange={(e) => setUsedMonths(parseInt(e.target.value, 10))}
          className="w-full h-2 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
        />
        <div className="flex justify-between text-[11px] text-muted-foreground font-mono">
          <span>1개월</span>
          <span>{Math.round(termMonths / 2)}개월</span>
          <span>{termMonths}개월 (만기)</span>
        </div>
      </div>

      {/* 산정 내역 */}
      <div className="bg-muted/30 p-3 rounded-lg space-y-1.5 border">
        <div className="flex justify-between text-muted-foreground">
          <span>잔여 렌탈료 위약금 (약관 산정)</span>
          <span className="font-mono font-medium text-foreground">{rentalPenalty.toLocaleString()}원</span>
        </div>
        <div className="flex justify-between text-muted-foreground">
          <span>초기 면제 등록비 반환금</span>
          <span className="font-mono font-medium text-foreground">{registrationRecovery.toLocaleString()}원</span>
        </div>
        <div className="flex justify-between items-baseline pt-2 border-t font-bold">
          <span className="text-foreground">예상 위약금 합계</span>
          <span className="text-destructive font-mono text-base">{totalEstimatedPenalty.toLocaleString()}원</span>
        </div>
      </div>

      {/* 면책 안내 문구 */}
      <div className="flex items-start gap-1.5 text-[11px] text-muted-foreground bg-amber-500/10 p-2.5 rounded-md border border-amber-500/20">
        <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
        <p className="leading-snug">
          본 계산은 약관 표준 산식에 따른 <strong className="text-foreground">참고용</strong>이며, 제품 훼손 상태 및 철거비, 결합할인 반환 여부에 따라 <strong className="text-foreground">실제 금액은 상담 시 확정</strong>됩니다.
        </p>
      </div>
    </div>
  );
}
export default PortalPenaltyCalculator;
