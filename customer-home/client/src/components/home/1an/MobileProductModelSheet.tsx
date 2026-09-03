import React, { useState, useEffect } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X, Check, Eye, Plus } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { MobileProductModelSheetDetail } from "./MobileProductModelSheetDetail";
import { getStoredSpecialChannel } from "@/lib/specialChannel";
import type { TermMonths, CareType } from "../../../../../shared/pricing";
import "./MobileProductModelSheet.css";

export interface ModelVariant {
  id: string;
  name?: string;
  monthlyFee: number;
  discountFee: number;
  image: string;
  specs?: string[];
  hasBadge?: boolean;
  variants?: any[];
  priceTable?: any;
  promotions?: any[];
}

export const CATEGORY_MODELS: Record<string, ModelVariant[]> = {
  purifier: [
    { id: "p1", monthlyFee: 29900, discountFee: 14900, image: "/products/coway_purifier.png", hasBadge: true },
    { id: "p2", monthlyFee: 34900, discountFee: 19900, image: "/products/coway_purifier.png", hasBadge: true },
    { id: "p3", monthlyFee: 27900, discountFee: 12900, image: "/products/coway_purifier.png" },
  ],
  air: [
    { id: "a1", monthlyFee: 28900, discountFee: 13900, image: "/products/coway_air.png", hasBadge: true },
    { id: "a2", monthlyFee: 34900, discountFee: 19900, image: "/products/coway_air.png", hasBadge: true },
    { id: "a3", monthlyFee: 31900, discountFee: 16900, image: "/products/coway_dehumidifier.png" },
  ],
  bidet: [
    { id: "b1", monthlyFee: 24900, discountFee: 9900, image: "/products/coway_bidet.png", hasBadge: true },
    { id: "b2", monthlyFee: 29900, discountFee: 14900, image: "/products/coway_bidet.png" },
  ],
  softener: [
    { id: "wf1", monthlyFee: 22900, discountFee: 7900, image: "/products/coway_softener.png", hasBadge: true },
    { id: "wf2", monthlyFee: 25900, discountFee: 10900, image: "/products/coway_softener.png" },
  ],
  mattress: [
    { id: "m1", monthlyFee: 49900, discountFee: 34900, image: "/products/coway_mattress.png", hasBadge: true },
    { id: "m2", monthlyFee: 55900, discountFee: 40900, image: "/products/coway_mattress.png" },
  ],
  style: [
    { id: "s1", monthlyFee: 44900, discountFee: 29900, image: "/products/coway_style.png", hasBadge: true },
    { id: "s2", monthlyFee: 44900, discountFee: 29900, image: "/products/coway_style.png" },
  ],
  induction: [
    { id: "i1", monthlyFee: 39900, discountFee: 24900, image: "/products/coway_induction.png", hasBadge: true },
    { id: "i2", monthlyFee: 41900, discountFee: 26900, image: "/products/coway_induction.png" },
  ],
  massage: [
    { id: "mc1", monthlyFee: 54900, discountFee: 39900, image: "/products/coway_massage.png", hasBadge: true },
    { id: "mc2", monthlyFee: 49900, discountFee: 34900, image: "/products/coway_massage.png", hasBadge: true },
    { id: "mc3", monthlyFee: 69900, discountFee: 54900, image: "/products/coway_massage.png" },
  ],
};

interface MobileProductModelSheetProps {
  isOpen: boolean;
  onClose: () => void;
  categoryKey: string;
  categoryName: string;
  selectedModelId: string;
  products?: any[];
  onSelectModel: (model: any) => void;
  onAddToCart?: (item: any) => void;
  isAddedToCart?: boolean;
}

export function MobileProductModelSheet({
  isOpen,
  onClose,
  categoryKey,
  categoryName,
  selectedModelId,
  products = [],
  onSelectModel,
  onAddToCart,
  isAddedToCart = false,
}: MobileProductModelSheetProps) {
  const { t } = useI18n();
  const catProducts = products.filter((p) => p.category === categoryKey || p.category === categoryName);
  const models: any[] = catProducts.length > 0 ? catProducts : (CATEGORY_MODELS[categoryKey] || CATEGORY_MODELS.purifier);

  const [activePreviewId, setActivePreviewId] = useState<string>(selectedModelId);
  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  const [selectedTerm, setSelectedTerm] = useState<TermMonths>(60);
  const [selectedCareType, setSelectedCareType] = useState<CareType>("self");

  const activeProduct = models.find((m) => m.id === activePreviewId) || models[0];
  const specialInfo = getStoredSpecialChannel();

  useEffect(() => {
    if (isOpen) {
      const initId = models.some((m) => m.id === selectedModelId) ? selectedModelId : models[0]?.id;
      setActivePreviewId(initId);
      const prod = models.find((m) => m.id === initId) || models[0];
      setSelectedVariantId(prod?.variants?.[0]?.id || "default");
    }
  }, [isOpen, selectedModelId, categoryKey]);

  if (!isOpen) return null;

  const handleApply = () => {
    if (activeProduct) {
      onSelectModel({ ...activeProduct, selectedVariantId, selectedTerm, selectedCareType });
      onClose();
    }
  };

  return (
    <DialogPrimitive.Root open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="mobile-model-sheet-backdrop" />
        <DialogPrimitive.Content className="mobile-model-sheet-container overflow-y-auto max-h-[90vh]">
          <div className="sheet-drag-handle" />
          <header className="sheet-header flex justify-between items-center pb-2 border-b">
            <DialogPrimitive.Title className="text-sm font-bold">
              {t("showroom.modelSheet.lineupTitle", { category: categoryName, count: models.length })}
            </DialogPrimitive.Title>
            <DialogPrimitive.Close className="sheet-close-btn p-1"><X size={18} /></DialogPrimitive.Close>
          </header>

          {/* 모델 목록 가로/카드 선택 */}
          <div className="flex gap-2 py-3 overflow-x-auto">
            {models.map((m) => {
              const isSelected = m.id === activePreviewId;
              return (
                <button
                  key={m.id}
                  onClick={() => {
                    setActivePreviewId(m.id);
                    setSelectedVariantId(m.variants?.[0]?.id || "default");
                  }}
                  className={`flex-shrink-0 p-2 border rounded-lg text-left transition-all ${
                    isSelected ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border opacity-70"
                  }`}
                >
                  <img src={m.image} alt={m.name || m.id} className="w-14 h-14 object-contain mx-auto" />
                  <div className="text-xs font-semibold mt-1 truncate w-20">{m.name || m.id}</div>
                  <div className="text-[11px] text-primary font-bold">월 {(m.monthlyFee || 0).toLocaleString()}원~</div>
                </button>
              );
            })}
          </div>

          {/* 선택 모델의 상세 폼 (색상 칩 + 약정 피커 + 실시간 견적) */}
          {activeProduct && (
            <MobileProductModelSheetDetail
              product={activeProduct}
              selectedVariantId={selectedVariantId}
              selectedTerm={selectedTerm}
              selectedCareType={selectedCareType}
              channel={specialInfo?.active ? "special" : "general"}
              onSelectVariant={setSelectedVariantId}
              onSelectTerm={setSelectedTerm}
              onSelectCareType={setSelectedCareType}
            />
          )}

          <div className="sheet-bottom-actions-bar flex gap-2 pt-4 border-t mt-4">
            <button type="button" className="sheet-apply-showroom-btn flex-1 py-2.5 bg-primary text-white text-xs font-bold rounded-lg flex items-center justify-center gap-1.5" onClick={handleApply}>
              <Eye size={15} /> <span>쇼룸에 적용</span>
            </button>
            {onAddToCart && activeProduct && (
              <button
                type="button"
                className="py-2.5 px-4 bg-muted text-foreground text-xs font-bold rounded-lg flex items-center gap-1"
                onClick={() => onAddToCart({ ...activeProduct, selectedVariantId, selectedTerm, selectedCareType })}
              >
                {isAddedToCart ? <><Check size={15} /> 담김</> : <><Plus size={15} /> 담기</>}
              </button>
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
