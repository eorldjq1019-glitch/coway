import React, { useState } from "react";
import { VariantColorChips } from "./VariantColorChips";
import { RentalTermPicker } from "./RentalTermPicker";
import { computeRentalQuote } from "../../../../../shared/rentalQuote";
import type { TermMonths, CareType, GlobalPricingRules } from "../../../../../shared/pricing";
import { CardCompareWidget } from "./CardCompareWidget";
import { addCompareProduct } from "@/lib/productCompare";
import { Scale, Camera, Ruler, Calendar, CheckSquare } from "lucide-react";
import { toast } from "sonner";
import { MyRoomPlacer } from "./MyRoomPlacer";
import { SizeCompareOverlay } from "./SizeCompareOverlay";
import { CareTimeline } from "./CareTimeline";
import { InstallCheck } from "./InstallCheck";
import { isDimensionsValid } from "@/lib/roomPlacer";
import { getCardDiscount } from "@/lib/cardDiscount";
import { Button } from "@/components/ui/button";
import { formatMonthlyOrInquiry } from "@/lib/priceLabel";
import { useI18n } from "@/lib/i18n/useI18n";
import { ProductBenefitStrip } from "./ProductBenefitStrip";
import { getLinkedProduct, PLACEHOLDER_LINK_TEXT } from "../../../../../shared/placeholderProductLinks";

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
  const { t } = useI18n();
  const quote = computeRentalQuote({
    priceTable: product?.priceTable,
    term: selectedTerm,
    careType: selectedCareType,
    channel,
    rules: pricingRules,
    promotions: product?.promotions,
  });

  const maxCardDiscount = getCardDiscount(pricingRules, { preferMax: true });
  const fee = quote?.monthlyFee ?? (product?.monthlyFee ?? null);
  const afterCardMonthly = (fee && maxCardDiscount > 0) ? Math.max(0, fee - maxCardDiscount) : null;

  const [placerOpen, setPlacerOpen] = useState(false);
  const [showSizeCompare, setShowSizeCompare] = useState(false);
  const [showTimeline, setShowTimeline] = useState(false);
  const [showInstallCheck, setShowInstallCheck] = useState(false);

  const selectedVariant = product?.variants?.find((v: any) => v.id === selectedVariantId) || product?.variants?.[0];
  const hasDimensions = isDimensionsValid(product?.dimensions);
  const linkedProduct = getLinkedProduct(product?.id);

  return (
    <div className="space-y-3.5 pt-2 border-t mt-3">
      <ProductBenefitStrip productId={product?.id ?? ""} />
      {product?.variants && product.variants.length > 0 && (
        <VariantColorChips variants={product.variants} selectedVariantId={selectedVariantId} onSelectVariant={onSelectVariant} />
      )}

      <RentalTermPicker
        priceTable={product?.priceTable}
        channel={channel}
        selectedTerm={selectedTerm}
        selectedCareType={selectedCareType}
        onSelectTerm={onSelectTerm}
        onSelectCareType={onSelectCareType}
      />

      <CardCompareWidget baseMonthlyFee={fee} selectedCardIssuer={selectedCardIssuer} selectedCardTier={selectedCardTier} onSelectCard={onSelectCard} />

      {showSizeCompare && hasDimensions && (
        <SizeCompareOverlay product={product} selectedVariant={selectedVariant} onClose={() => setShowSizeCompare(false)} />
      )}

      {showTimeline && <CareTimeline termMonths={selectedTerm} careType={selectedCareType} />}
      {showInstallCheck && <InstallCheck category={product?.category || "정수기"} />}

      <div className="p-3 bg-muted/40 rounded-lg border text-xs space-y-1.5">
        <div className="flex justify-between items-baseline">
          <span className="text-muted-foreground">렌탈료 (약정 {selectedTerm}개월)</span>
          <span className="text-base font-bold text-foreground font-mono">
            {fee && fee > 0 ? `월 ${fee.toLocaleString()}원` : formatMonthlyOrInquiry(fee)}
          </span>
        </div>
        {fee && fee > 0 ? (
          <div className="flex justify-between items-baseline text-[11px] text-primary">
            <span>{maxCardDiscount > 0 ? "제휴카드 최대 청구할인 시" : "제휴카드 혜택"}</span>
            <span className="font-bold font-mono">
              {afterCardMonthly !== null ? `월 ${afterCardMonthly.toLocaleString()}원~` : "제휴카드 할인은 상담 시 안내"}
            </span>
          </div>
        ) : (
          <div className="text-[11px] text-muted-foreground">
            {t("showroom.cart.priceInquiryFootnote")}
          </div>
        )}
      </div>

      <div className="space-y-2 pt-1">
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setPlacerOpen(true)} className="h-8 text-xs gap-1">
            <Camera size={13} /> 놓아보기
          </Button>
          {hasDimensions ? (
            <Button type="button" variant={showSizeCompare ? "default" : "outline"} size="sm" onClick={() => setShowSizeCompare(!showSizeCompare)} className="h-8 text-xs gap-1">
              <Ruler size={13} /> 크기 비교
            </Button>
          ) : (
            <Button type="button" variant={showTimeline ? "default" : "outline"} size="sm" onClick={() => setShowTimeline(!showTimeline)} className="h-8 text-xs gap-1">
              <Calendar size={13} /> 관리 일정
            </Button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          {hasDimensions && (
            <Button type="button" variant={showTimeline ? "default" : "outline"} size="sm" onClick={() => setShowTimeline(!showTimeline)} className="h-8 text-xs gap-1">
              <Calendar size={13} /> 관리 일정
            </Button>
          )}
          <Button type="button" variant={showInstallCheck ? "default" : "outline"} size="sm" onClick={() => setShowInstallCheck(!showInstallCheck)} className={`h-8 text-xs gap-1 ${!hasDimensions ? "col-span-2" : ""}`}>
            <CheckSquare size={13} /> 설치 가능 진단
          </Button>
        </div>

        <div className="flex justify-end pt-1">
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

      {linkedProduct && (
        <div className="pt-1">
          <a
            href={`/product/${linkedProduct.productId}`}
            className="flex items-center justify-center gap-1.5 w-full py-2 px-3 text-xs font-semibold text-primary bg-primary/10 hover:bg-primary/15 rounded-lg transition-colors"
          >
            <span>{PLACEHOLDER_LINK_TEXT.viewReal}</span>
          </a>
        </div>
      )}

      <MyRoomPlacer open={placerOpen} onClose={() => setPlacerOpen(false)} product={product} selectedVariant={selectedVariant} />
    </div>
  );
}
export default MobileProductModelSheetDetail;
