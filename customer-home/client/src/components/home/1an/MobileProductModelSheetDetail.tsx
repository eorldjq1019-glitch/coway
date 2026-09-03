import React, { useState } from "react";
import { VariantColorChips } from "./VariantColorChips";
import { RentalTermPicker } from "./RentalTermPicker";
import { computeRentalQuote } from "../../../../../shared/rentalQuote";
import type { TermMonths, CareType, GlobalPricingRules } from "../../../../../shared/pricing";

import { CardCompareWidget } from "./CardCompareWidget";
import { addCompareProduct } from "@/lib/productCompare";
import { Scale, Camera, Ruler } from "lucide-react";
import { toast } from "sonner";
import { MyRoomPlacer } from "./MyRoomPlacer";
import { SizeCompareOverlay } from "./SizeCompareOverlay";
import { isDimensionsValid } from "@/lib/roomPlacer";
import { Button } from "@/components/ui/button";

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
  // 제휴카드 최대 할인 (기본 안내용: 30만/70만/150만 구간 중 최고)
  const maxCardDiscount = pricingRules?.cards
    ? Math.max(...pricingRules.cards.flatMap((c) => c.tiers.map((t) => t.discount)), 15000)
    : 15000;
  const fee = quote?.monthlyFee ?? (product?.monthlyFee ?? 0);
  const afterCardMonthly = Math.max(0, fee - maxCardDiscount);

  const [placerOpen, setPlacerOpen] = useState(false);
  const [showSizeCompare, setShowSizeCompare] = useState(false);

  const selectedVariant =
    product?.variants?.find((v: any) => v.id === selectedVariantId) || product?.variants?.[0];
  const hasDimensions = isDimensionsValid(product?.dimensions);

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

      {/* 실제 크기 비교 오버레이 (치수 있을 때만 토글) */}
      {showSizeCompare && hasDimensions && (
        <SizeCompareOverlay
          product={product}
          selectedVariant={selectedVariant}
          onClose={() => setShowSizeCompare(false)}
        />
      )}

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

      {/* 액션 버튼 그룹 */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setPlacerOpen(true)}
            className="flex-1 h-8 text-xs gap-1.5"
          >
            <Camera size={13} /> 우리 집에 놓아보기
          </Button>

          {hasDimensions && (
            <Button
              type="button"
              variant={showSizeCompare ? "default" : "outline"}
              size="sm"
              onClick={() => setShowSizeCompare(!showSizeCompare)}
              className="flex-1 h-8 text-xs gap-1.5"
            >
              <Ruler size={13} /> 실제 크기 비교
            </Button>
          )}
        </div>

        {/* 모델 비교 추가 버튼 */}
        <div className="flex justify-end">
          <button
            onClick={() => {
              const res = addCompareProduct(product);
              if (res.success) toast.success("비교 목록에 추가되었습니다.");
              else if (res.reason === "category_mismatch") toast.error("동일 카테고리의 제품만 비교할 수 있습니다.");
              else if (res.reason === "max_limit") toast.error("비교는 최대 3개 제품까지 가능합니다.");
              else if (res.reason === "already_added") toast.info("이미 비교 목록에 담긴 제품입니다.");
            }}
            className="text-xs text-primary font-semibold flex items-center gap-1 hover:underline"
          >
            <Scale size={13} /> 다른 모델과 비교하기
          </button>
        </div>
      </div>

      {/* 우리 집 사진에 놓아보기 모달 */}
      <MyRoomPlacer
        open={placerOpen}
        onClose={() => setPlacerOpen(false)}
        product={product}
        selectedVariant={selectedVariant}
      />
    </div>
  );
}

export default MobileProductModelSheetDetail;
