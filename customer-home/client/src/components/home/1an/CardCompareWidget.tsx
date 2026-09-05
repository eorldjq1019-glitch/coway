import React, { useState } from "react";
import { CreditCard, Check, Info } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { computeCardCompare } from "@/lib/cardCompare";
import { useI18n } from "@/lib/i18n/useI18n";
import { Button } from "@/components/ui/button";

interface Props {
  baseMonthlyFee: number;
  selectedCardIssuer?: string;
  selectedCardTier?: number;
  onSelectCard?: (issuer: string, tier: number) => void;
}

const SPEND_TIERS = [
  { label: "30만 이상", value: 300000 },
  { label: "70만 이상", value: 700000 },
  { label: "150만 이상", value: 1500000 },
];

export function CardCompareWidget({
  baseMonthlyFee,
  selectedCardIssuer,
  selectedCardTier = 300000,
  onSelectCard,
}: Props) {
  const { t } = useI18n();
  const [activeSpend, setActiveSpend] = useState<number>(selectedCardTier || 300000);
  const { data: rules } = trpc.pricingRules.get.useQuery(undefined, { staleTime: 60_000 });

  const cards = rules?.cards || [];
  const comparedList = computeCardCompare(baseMonthlyFee, cards, activeSpend);
  const isVerified = Boolean(rules?.cardsVerifiedAt);

  return (
    <div className={`space-y-3 rounded-lg border bg-card p-3.5 text-xs ${!isVerified ? "opacity-50 pointer-events-none select-none" : ""}`}>
      {!isVerified && (
        <div className="p-2.5 rounded-md bg-muted text-center font-bold text-foreground text-xs border border-border">
          {t("cardCompare.consultNotice")}
        </div>
      )}
      {/* 헤더 및 실적 구간 선택 */}
      <div className="flex items-center justify-between border-b pb-2">
        <div className="flex items-center gap-1.5 font-bold text-foreground">
          <CreditCard className="w-4 h-4 text-primary" />
          <span>제휴카드 청구할인 비교</span>
        </div>
        <div className="flex gap-1">
          {SPEND_TIERS.map((tier) => (
            <button
              key={tier.value}
              onClick={() => {
                setActiveSpend(tier.value);
                if (selectedCardIssuer && onSelectCard) {
                  onSelectCard(selectedCardIssuer, tier.value);
                }
              }}
              className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                activeSpend === tier.value
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              {tier.label}
            </button>
          ))}
        </div>
      </div>

      {/* 카드별 혜택 및 실부담 목록 */}
      <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
        {comparedList.length === 0 && (
          <div className="py-4 text-center text-muted-foreground text-[11px]">
            등록된 제휴카드 정보가 없습니다.
          </div>
        )}
        {comparedList.map((card) => {
          const isSelected = selectedCardIssuer === card.issuer && selectedCardTier === activeSpend;
          return (
            <div
              key={card.issuer}
              onClick={() => onSelectCard?.(card.issuer, activeSpend)}
              className={`p-2 rounded-md border flex items-center justify-between cursor-pointer transition-all ${
                isSelected
                  ? "border-primary bg-primary/5 ring-1 ring-primary"
                  : "border-muted hover:border-foreground/30 bg-background"
              }`}
            >
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-foreground">{card.issuer}카드</span>
                  <span className="text-[11px] text-muted-foreground">
                    ({card.annualFee === null ? "연회비 카드사 확인" : `연회비 ${card.annualFee.toLocaleString()}원`})
                  </span>
                </div>
                <div className="text-[11px] text-muted-foreground">
                  월 <strong className="text-emerald-600 font-mono">-{card.discount.toLocaleString()}원</strong> 할인
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="text-right">
                  <span className="text-[11px] text-muted-foreground block">실제 월 부담</span>
                  <span className="font-bold text-foreground font-mono text-xs">
                    {card.netMonthlyFee.toLocaleString()}원
                  </span>
                </div>
                {isSelected && <Check className="w-4 h-4 text-primary" />}
              </div>
            </div>
          );
        })}
      </div>

      {/* 안내 문구 (외부 링크 없음) */}
      <div className="flex items-start gap-1.5 pt-2 border-t text-[11px] text-muted-foreground">
        <Info className="w-3.5 h-3.5 text-muted-foreground shrink-0 mt-0.5" />
        <p className="leading-tight">
          카드 신청 및 발급 조건, 청구할인 상세 방법은 <strong className="text-foreground">상담 시 친절히 안내</strong>해 드립니다.
        </p>
      </div>
    </div>
  );
}
export default CardCompareWidget;
