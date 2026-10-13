import React, { useState, useEffect } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X, Check, Eye, Plus, Search } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { useFlag } from "@/contexts/FlagContext";
import { visibleCareTypes, defaultCareType } from "@/lib/careTypeVisibility";
import { MobileProductModelSheetDetail } from "./MobileProductModelSheetDetail";
import { EmptyCatalogNotice } from "./EmptyCatalogNotice";
import { isApplianceMatch } from "@/lib/applianceCategoryMap";
import { CATEGORY_LABELS, resolveCategoryAlias } from "@shared/categoryLabels";
import { getStoredSpecialChannel } from "@/lib/specialChannel";
import type { TermMonths, CareType } from "../../../../../shared/pricing";
import { MobileProductModelSheetPrice } from "./MobileProductModelSheetPrice";
import { useProductImageFallback } from "@/hooks/useProductImageFallback";
import { getUniformScale } from "@shared/productImageBBox";
import "./MobileProductModelSheet.css";

interface MobileProductModelSheetProps {
  isOpen: boolean; onClose: () => void;
  categoryKey: string; categoryName: string; selectedModelId: string;
  products?: any[]; status?: "loading" | "ready" | "empty" | "error";
  onRetry?: () => void; onSelectModel: (model: any) => void;
  onAddToCart?: (item: any) => void; isAddedToCart?: boolean; onOpenConsult?: () => void;
}

export function MobileProductModelSheet({
  isOpen, onClose, categoryKey, categoryName, selectedModelId,
  products = [], status = "ready", onRetry, onSelectModel,
  onAddToCart, isAddedToCart = false, onOpenConsult,
}: MobileProductModelSheetProps) {
  const { t } = useI18n();
  const targetLabel = CATEGORY_LABELS[categoryKey] || categoryName;
  const resolvedTargetLabel = resolveCategoryAlias(targetLabel);
  const allModels = products.filter((p) => {
    const pCat = resolveCategoryAlias(p.category);
    return isApplianceMatch(categoryKey, p.category) || isApplianceMatch(categoryKey, pCat) ||
      p.category === targetLabel || pCat === resolvedTargetLabel || p.category === categoryName || pCat === categoryName;
  });

  const [searchQuery, setSearchQuery] = useState("");
  const showSearch = allModels.length > 30;
  const qTrim = searchQuery.trim().toLowerCase();
  const models = showSearch && qTrim
    ? allModels.filter((m) => (m.name || "").toLowerCase().includes(qTrim) || (m.model || "").toLowerCase().includes(qTrim))
    : allModels;

  const [activePreviewId, setActivePreviewId] = useState<string>(selectedModelId);
  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  const [selectedTerm, setSelectedTerm] = useState<TermMonths>(60);
  const [selectedCareType, setSelectedCareType] = useState<CareType>("self");

  const activeProduct = models.find((m) => m.id === activePreviewId) || models[0];
  const specialInfo = getStoredSpecialChannel();

  useEffect(() => {
    if (isOpen && models.length > 0) {
      const initId = models.some((m) => m.id === selectedModelId) ? selectedModelId : models[0]?.id;
      setActivePreviewId(initId);
      const prod = models.find((m) => m.id === initId) || models[0];
      setSelectedVariantId(prod?.variants?.[0]?.id || "default");
    }
  }, [isOpen, selectedModelId, categoryKey, models.length]);

  const selfOn = useFlag("filter_autodelivery");
  useEffect(() => {
    const list = activeProduct?.priceTable?.careTypes?.length
      ? activeProduct.priceTable.careTypes
      : [{ type: "visit" as const }, { type: "self" as const }];
    if (!visibleCareTypes(list, selfOn).some((c: { type: CareType }) => c.type === selectedCareType)) {
      setSelectedCareType(defaultCareType(list, selfOn));
    }
  }, [activeProduct, selfOn, selectedCareType]);

  const { getProductImageOnError } = useProductImageFallback();
  if (!isOpen) return null;
  const isUnavailable = models.length === 0 || status === "loading" || status === "error";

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

          {showSearch && (
            <div className="pt-2 px-1 relative">
              <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder={t("showroom.modelSheet.searchPlaceholder")} className="w-full text-xs p-2 pl-7 rounded-md border border-border bg-background focus:outline-none" />
              <Search size={13} className="absolute left-3 top-4 text-muted-foreground" />
            </div>
          )}

          {isUnavailable ? (
            <EmptyCatalogNotice
              status={status === "loading" ? "loading" : status === "error" ? "error" : "empty"}
              categoryName={categoryName} onRetry={onRetry} onOpenConsult={onOpenConsult}
            />
          ) : (
            <>
              <div className="flex shrink-0 gap-2 py-3 overflow-x-auto">
                {models.map((m) => {
                  const isSelected = m.id === activePreviewId;
                  const uniform = getUniformScale(m.image || m.model || m.id, 96, m.category || categoryKey);
                  return (
                    <button
                      key={m.id}
                      onClick={() => { setActivePreviewId(m.id); setSelectedVariantId(m.variants?.[0]?.id || "default"); }}
                      className={`flex-shrink-0 w-24 p-2 border rounded-lg text-left transition-all ${
                        isSelected ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border opacity-70"
                      }`}
                    >
                      <div className="w-14 h-14 mx-auto flex items-center justify-center overflow-hidden relative">
                        <img src={m.image} alt={m.name || m.id} style={uniform.style} onError={getProductImageOnError(m.category || m.id)} />
                      </div>
                      <div className="text-xs font-semibold mt-1 line-clamp-2 w-full break-keep">{m.name || m.id}</div>
                      <MobileProductModelSheetPrice fee={m.monthlyFee} />
                    </button>
                  );
                })}
              </div>

              {activeProduct && (
                <MobileProductModelSheetDetail
                  product={activeProduct} selectedVariantId={selectedVariantId}
                  selectedTerm={selectedTerm} selectedCareType={selectedCareType}
                  channel={specialInfo?.active ? "special" : "general"}
                  onSelectVariant={setSelectedVariantId} onSelectTerm={setSelectedTerm} onSelectCareType={setSelectedCareType}
                />
              )}

              <div className="sheet-bottom-actions-bar flex gap-2 pt-4 border-t mt-4">
                <button type="button" className="sheet-apply-showroom-btn flex-1 py-2.5 bg-primary text-white text-xs font-bold rounded-lg flex items-center justify-center gap-1.5" onClick={handleApply}>
                  <Eye size={15} /> <span>{t("showroom.sheet.applyShowroom")}</span>
                </button>
                {onAddToCart && activeProduct && (
                  <button type="button" className="py-2.5 px-4 bg-muted text-foreground text-xs font-bold rounded-lg flex items-center gap-1" onClick={() => onAddToCart({ ...activeProduct, selectedVariantId, selectedTerm, selectedCareType })}>
                    {isAddedToCart ? <><Check size={15} /> {t("showroom.sheet.added")}</> : <><Plus size={15} /> {t("showroom.sheet.add")}</>}
                  </button>
                )}
              </div>
            </>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
