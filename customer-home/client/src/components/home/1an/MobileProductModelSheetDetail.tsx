import React from "react";
import { VariantColorChips } from "./VariantColorChips";
import { RentalTermPicker } from "./RentalTermPicker";
import { computeRentalQuote } from "../../../../../shared/rentalQuote";
import type { TermMonths, CareType, GlobalPricingRules } from "../../../../../shared/pricing";

import { CardCompareWidget } from "./CardCompareWidget";

interface Props {
  product: any;
  selectedVariantId: string;
  selectedTerm: TermMonths;
  selectedCareType: CareType;
  channel?: "general" | "special";
  onSelectVariant: (id: string) => void;
  onSelectTerm: (term: TermMonths) => void;
  onSelectCareType: (care: CareType) => void;
  pricingRules?: GlobalPricingRules;
  selectedCardIssuer?: string;
  selectedCardTier?: number;
  onSelectCard?: (issuer: string, tier: number) => void;
}

export function MobileProductModelSheetDetail({
  product,
  selectedVariantId,
  selectedTerm,
  selectedCareType,
  channel = "general",
  onSelectVariant,
  onSelectTerm,
  onSelectCareType,
  pricingRules,
  selectedCardIssuer,
  selectedCardTier,
  onSelectCard,
}: Props) {
  const quote = computeRentalQuote({
    priceTable: product?.priceTable,
    term: selectedTerm,
    careType: selectedCareType,
    channel,
    rules: pricingRules,
    promotions: product?.promotions,
  });

  // 제휴카드 최대 할인 (기본 안내용: 30만/70만/150만 구간 중 최고)
  const maxCardDiscount = pricingRules?.cards
    ? Math.max(...pricingRules.cards.flatMap((c) => c.tiers.map((t) => t.discount)), 15000)
    : 15000;
  const fee = quote?.monthlyFee ?? (product?.monthlyFee ?? 0);
  const afterCardMonthly = Math.max(0, fee - maxCardDiscount);

  return (
    <div className="space-y-4 pt-2 border-t mt-3">
      {/* 색상 선택 칩 */}
      {product?.variants && product.variants.length > 0 && (
        <VariantColorChips
          variants={product.variants}
          selectedVariantId={selectedVariantId}
          onSelectVariant={onSelectVariant}
        />
      )}

      {/* 약정 & 관리방식 피커 */}
      <RentalTermPicker
        priceTable={product?.priceTable}
        channel={channel}
        selectedTerm={selectedTerm}
        selectedCareType={selectedCareType}
        onSelectTerm={onSelectTerm}
        onSelectCareType={onSelectCareType}
      />

      {/* 제휴카드 비교 위젯 */}
      <CardCompareWidget
        baseMonthlyFee={fee}
        selectedCardIssuer={selectedCardIssuer}
        selectedCardTier={selectedCardTier}
        onSelectCard={onSelectCard}
      />

      {/* 실시간 견적 요약 바 */}
      <div className="p-3 bg-muted/40 rounded-lg border text-xs space-y-1.5">
        <div className="flex justify-between items-baseline">
          <span className="text-muted-foreground">렌탈료 (약정 {selectedTerm}개월)</span>
          <span className="text-base font-bold text-foreground font-mono">
            월 {fee.toLocaleString()}원
          </span>
        </div>
        <div className="flex justify-between items-baseline text-[11px] text-primary">
          <span>제휴카드 최대 청구할인 시</span>
          <span className="font-bold font-mono">
            월 {afterCardMonthly.toLocaleString()}원~
          </span>
        </div>
      </div>
    </div>
  );
}

export default MobileProductModelSheetDetail;
