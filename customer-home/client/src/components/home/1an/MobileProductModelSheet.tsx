import React, { useState, useEffect } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X, Check, Eye, Plus } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import "./MobileProductModelSheet.css";

export interface ModelVariant {
  id: string;
  monthlyFee: number;
  discountFee: number;
  image: string;
  specCount: number;
  hasBadge?: boolean;
}

export const CATEGORY_MODELS: Record<string, ModelVariant[]> = {
  purifier: [
    { id: "p1", monthlyFee: 29900, discountFee: 14900, image: "/products/coway_purifier.png", specCount: 2, hasBadge: true },
    { id: "p2", monthlyFee: 34900, discountFee: 19900, image: "/products/coway_purifier.png", specCount: 2, hasBadge: true },
    { id: "p3", monthlyFee: 27900, discountFee: 12900, image: "/products/coway_purifier.png", specCount: 2 },
  ],
  air: [
    { id: "a1", monthlyFee: 28900, discountFee: 13900, image: "/products/coway_air.png", specCount: 2, hasBadge: true },
    { id: "a2", monthlyFee: 34900, discountFee: 19900, image: "/products/coway_air.png", specCount: 2, hasBadge: true },
    { id: "a3", monthlyFee: 31900, discountFee: 16900, image: "/products/coway_dehumidifier.png", specCount: 2 },
  ],
  bidet: [
    { id: "b1", monthlyFee: 24900, discountFee: 9900, image: "/products/coway_bidet.png", specCount: 2, hasBadge: true },
    { id: "b2", monthlyFee: 29900, discountFee: 14900, image: "/products/coway_bidet.png", specCount: 2 },
  ],
  softener: [
    { id: "wf1", monthlyFee: 22900, discountFee: 7900, image: "/products/coway_softener.png", specCount: 2, hasBadge: true },
    { id: "wf2", monthlyFee: 25900, discountFee: 10900, image: "/products/coway_softener.png", specCount: 2 },
  ],
  mattress: [
    { id: "m1", monthlyFee: 49900, discountFee: 34900, image: "/products/coway_mattress.png", specCount: 2, hasBadge: true },
    { id: "m2", monthlyFee: 55900, discountFee: 40900, image: "/products/coway_mattress.png", specCount: 2 },
  ],
  style: [
    { id: "s1", monthlyFee: 44900, discountFee: 29900, image: "/products/coway_style.png", specCount: 2, hasBadge: true },
    { id: "s2", monthlyFee: 44900, discountFee: 29900, image: "/products/coway_style.png", specCount: 2 },
  ],
  induction: [
    { id: "i1", monthlyFee: 39900, discountFee: 24900, image: "/products/coway_induction.png", specCount: 2, hasBadge: true },
    { id: "i2", monthlyFee: 41900, discountFee: 26900, image: "/products/coway_induction.png", specCount: 2 },
  ],
  massage: [
    { id: "mc1", monthlyFee: 54900, discountFee: 39900, image: "/products/coway_massage.png", specCount: 2, hasBadge: true },
    { id: "mc2", monthlyFee: 49900, discountFee: 34900, image: "/products/coway_massage.png", specCount: 2, hasBadge: true },
    { id: "mc3", monthlyFee: 69900, discountFee: 54900, image: "/products/coway_massage.png", specCount: 2 },
  ],
};

interface MobileProductModelSheetProps {
  isOpen: boolean;
  onClose: () => void;
  categoryKey: string;
  categoryName: string;
  selectedModelId: string;
  onSelectModel: (model: ModelVariant) => void;
  onAddToCart?: (model: ModelVariant) => void;
  isAddedToCart?: boolean;
}

export function MobileProductModelSheet({
  isOpen,
  onClose,
  categoryKey,
  categoryName,
  selectedModelId,
  onSelectModel,
  onAddToCart,
  isAddedToCart = false,
}: MobileProductModelSheetProps) {
  const { t } = useI18n();
  const models = CATEGORY_MODELS[categoryKey] || CATEGORY_MODELS.purifier;
  const [activePreviewId, setActivePreviewId] = useState<string>(() => {
    return models.some((m) => m.id === selectedModelId) ? selectedModelId : models[0]?.id ?? "p1";
  });

  useEffect(() => {
    if (isOpen) {
      setActivePreviewId(models.some((m) => m.id === selectedModelId) ? selectedModelId : models[0]?.id ?? "p1");
    }
  }, [isOpen, selectedModelId, categoryKey, models]);

  if (!isOpen) return null;

  const currentPreview = models.find((m) => m.id === activePreviewId) || models[0];
  const handleApplyToShowroom = () => {
    if (currentPreview) {
      onSelectModel(currentPreview);
      onClose();
    }
  };

  const currentPreviewName = currentPreview ? t(`showroom.model.${currentPreview.id}.name`) : "";
  const currentPreviewBadge = currentPreview?.hasBadge ? t(`showroom.model.${currentPreview.id}.badge`) : undefined;
  const currentPreviewSpecs = currentPreview ? Array.from({ length: currentPreview.specCount }, (_, i) => t(`showroom.model.${currentPreview.id}.spec${i + 1}`)) : [];

  return (
    <DialogPrimitive.Root open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="mobile-model-sheet-backdrop" />
        <DialogPrimitive.Content className="mobile-model-sheet-container" aria-describedby={undefined}>
          <div className="sheet-drag-handle" />
          <header className="sheet-header">
            <div className="sheet-title-group">
              <DialogPrimitive.Title asChild>
                <h3>{t("showroom.modelSheet.lineupTitle", { category: categoryName, count: models.length })}</h3>
              </DialogPrimitive.Title>
            </div>
            <DialogPrimitive.Close asChild>
              <button type="button" className="sheet-close-btn" aria-label={t("a11y.common.close")}>
                <X size={18} />
              </button>
            </DialogPrimitive.Close>
          </header>

          <div
            className="sheet-live-viewfinder-window is-clickable"
            key={currentPreview?.id}
            onClick={handleApplyToShowroom}
            title={t("showroom.modelSheet.tapToApply")}
          >
            <div className="viewfinder-image-box">
              <img src={currentPreview?.image} alt={currentPreviewName} className="viewfinder-img" />
            </div>
            <div className="viewfinder-meta-box">
              <div className="viewfinder-badge-row">
                {currentPreviewBadge && <span className="viewfinder-badge">{currentPreviewBadge}</span>}
                <span className="viewfinder-cat">{categoryName}</span>
                <span className="viewfinder-tap-hint"><Eye size={11} /> {t("showroom.modelSheet.tapToApply")}</span>
              </div>
              <h4 className="viewfinder-title">{currentPreviewName}</h4>
              <div className="viewfinder-price-row">
                <span className="viewfinder-monthly">{t("showroom.product.monthlyFee", { fee: currentPreview?.monthlyFee.toLocaleString() ?? "0" })}</span>
                <span className="viewfinder-card">{t("showroom.product.affiliateCardFee", { fee: currentPreview?.discountFee.toLocaleString() ?? "0" })}</span>
              </div>
              <div className="viewfinder-specs">
                {currentPreviewSpecs.map((s) => (
                  <span key={s} className="viewfinder-spec-chip">{s}</span>
                ))}
              </div>
            </div>
          </div>

          <div className="sheet-models-list">
            {models.map((m) => {
              const isPreviewing = m.id === activePreviewId;
              const mName = t(`showroom.model.${m.id}.name`);
              return (
                <button
                  key={m.id}
                  type="button"
                  className={`sheet-model-card ${isPreviewing ? "is-previewing" : ""}`}
                  onClick={() => (isPreviewing ? handleApplyToShowroom() : setActivePreviewId(m.id))}
                >
                  <div className="sheet-model-thumb">
                    <img src={m.image} alt={mName} />
                  </div>
                  <div className="sheet-model-details">
                    <h4>{mName}</h4>
                    <div className="sheet-model-pricing">
                      <span className="monthly-bold">{t("showroom.product.monthlyFee", { fee: m.monthlyFee.toLocaleString() })}</span>
                    </div>
                  </div>
                  <div className="sheet-select-indicator">
                    {isPreviewing ? (
                      <span className="preview-active-tag"><Check size={12} /> {t("showroom.modelSheet.previewingTag")}</span>
                    ) : (
                      <span className="preview-tap-btn">{t("showroom.modelSheet.compare")}</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="sheet-bottom-actions-bar">
            <button type="button" className="sheet-apply-showroom-btn" onClick={handleApplyToShowroom}>
              <Eye size={15} />
              <span>{t("showroom.modelSheet.viewInShowroom")}</span>
            </button>
            {onAddToCart && currentPreview && (
              <button
                type="button"
                className={`sheet-cart-add-btn ${isAddedToCart ? "is-active" : ""}`}
                onClick={() => onAddToCart(currentPreview)}
              >
                {isAddedToCart ? <><Check size={15} /> {t("showroom.cart.added")}</> : <><Plus size={15} /> {t("showroom.cart.addPlan")}</>}
              </button>
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
