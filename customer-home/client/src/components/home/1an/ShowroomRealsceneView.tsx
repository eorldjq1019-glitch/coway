import React, { useState, useRef, useEffect } from "react";
import { ChevronLeft, ChevronRight, Plus, Check, Layers, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { Product } from "../types";
import { APPLIANCE_LINEUP, ApplianceItem } from "./ShowroomBottomApplianceBar";
import { MobileProductModelSheet } from "./MobileProductModelSheet";
import { useApplianceModels } from "../../../hooks/useApplianceModels";
import { ROOM_REAL_SCENES, MODEL_SPECIFIC_SCENES, getRealScene, getFallbackScene, resolveSceneImage, resolveProductSceneImage } from "./realsceneTypes";
import { useGpuDetector } from "../../../hooks/useGpuDetector";
import { SceneImage } from "./SceneImage";
import { formatMonthlyOrInquiry } from "@/lib/priceLabel";
import "./ShowroomRealsceneView.css";

export { ROOM_REAL_SCENES, MODEL_SPECIFIC_SCENES, getRealScene, getFallbackScene, resolveSceneImage };

interface ShowroomRealsceneViewProps {
  housingTypeId?: string;
  currentAppliance: ApplianceItem;
  onSelectAppliance: (item: ApplianceItem) => void;
  products: Product[];
  currentModelIndex: number;
  onModelIndexChange: (idx: number) => void;
  selectedIds: string[];
  onToggleProduct: (product: Product) => void;
}

export function ShowroomRealsceneView({
  housingTypeId,
  currentAppliance,
  onSelectAppliance,
  products,
  currentModelIndex,
  onModelIndexChange,
  selectedIds,
  onToggleProduct,
}: ShowroomRealsceneViewProps) {
  const { t } = useI18n();
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [appliedToast, setAppliedToast] = useState<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const gpu = useGpuDetector();

  const models = useApplianceModels(currentAppliance.id, products);
  const safeIdx = Math.max(0, Math.min(Math.max(0, models.length - 1), currentModelIndex));
  const activeModel = models[safeIdx] ?? models[0];

  const primarySceneImg = resolveProductSceneImage(activeModel, (activeModel as any)?.selectedVariantId, housingTypeId);
  const activeSceneImg = failedSrc === primarySceneImg ? getFallbackScene(currentAppliance.id) : primarySceneImg;

  const handleImgError = () => {
    setFailedSrc(primarySceneImg);
  };

  const currentIndexInLineup = APPLIANCE_LINEUP.findIndex((a) => a.id === currentAppliance.id);
  const totalCount = APPLIANCE_LINEUP.length;

  useEffect(() => {
    const prevItem = APPLIANCE_LINEUP[(currentIndexInLineup - 1 + totalCount) % totalCount];
    const nextItem = APPLIANCE_LINEUP[(currentIndexInLineup + 1) % totalCount];
    if (prevItem) { new Image().src = resolveSceneImage(housingTypeId, prevItem.id); }
    if (nextItem) { new Image().src = resolveSceneImage(housingTypeId, nextItem.id); }
  }, [currentIndexInLineup, housingTypeId, totalCount]);

  const triggerAppliedToast = (modelName: string) => {
    setAppliedToast(modelName);
    setTimeout(() => setAppliedToast(null), 2000);
  };

  const handlePrevScene = () => {
    const prevIdx = (currentIndexInLineup - 1 + totalCount) % totalCount;
    const prevItem = APPLIANCE_LINEUP[prevIdx];
    if (prevItem) { onSelectAppliance(prevItem); onModelIndexChange(0); }
  };

  const handleNextScene = () => {
    const nextIdx = (currentIndexInLineup + 1) % totalCount;
    const nextItem = APPLIANCE_LINEUP[nextIdx];
    if (nextItem) { onSelectAppliance(nextItem); onModelIndexChange(0); }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (touch) touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current) return;
    const touch = e.changedTouches[0];
    if (!touch) return;

    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 40) {
      if (dx < 0) handleNextScene();
      else handlePrevScene();
    } else if (Math.abs(dy) > 40) {
      if (dy < 0) {
        setIsSheetOpen(true);
      } else if (models.length > 1) {
        const nextModelIdx = (safeIdx + 1) % models.length;
        onModelIndexChange(nextModelIdx);
        const nextM = models[nextModelIdx];
        if (nextM) triggerAppliedToast((nextM as any).nameKey ? t((nextM as any).nameKey) : (nextM.name || nextM.id));
      }
    }
  };

  const categoryProducts = products.filter((p) => p.category === currentAppliance.category || p.room === currentAppliance.room);
  const matchedProduct = categoryProducts[0] ?? null;
  const isSelected = matchedProduct ? selectedIds.includes(matchedProduct.id) : false;

  return (
    <div
      className={`realscene-mobile-stage ${gpu.isLowEndDevice ? "is-low-end" : ""}`}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="mobile-scene-bg-wrap">
        <SceneImage
          src={activeSceneImg}
          alt={activeModel ? ((activeModel as any).nameKey ? t((activeModel as any).nameKey) : activeModel.name) : t(`showroom.realscene.${currentAppliance.id}.title`)}
          isLowEnd={gpu.isLowEndDevice}
          onError={handleImgError}
        />
        <div className="mobile-scene-light-gradient" />
      </div>

      {appliedToast ? (
        <div className="mobile-swipe-hint-pill toast-applied">
          <Sparkles size={11} />
          <span>{t("showroom.realscene.toastApplied", { model: appliedToast })}</span>
        </div>
      ) : (
        <div className="mobile-swipe-hint-pill">
          <Sparkles size={11} />
          <span>{t("showroom.realscene.swipeHint")}</span>
        </div>
      )}

      <div className="mobile-slim-capsule-anchor">
        <div className="slim-floating-capsule-bar">
          <button type="button" className="capsule-info-toggle-btn" onClick={() => setIsSheetOpen(true)}>
            <span className="capsule-name">{activeModel ? ((activeModel as any).nameKey ? t((activeModel as any).nameKey) : activeModel.name) : ""}</span>
            <span className="capsule-price">{formatMonthlyOrInquiry(activeModel?.monthlyFee, t)}</span>
          </button>

          <div className="capsule-actions-row">
            <button type="button" className="capsule-models-btn" onClick={() => setIsSheetOpen(true)} aria-label={t("a11y.realscene.lineup")}>
              <Layers size={13} />
              <span>{t("showroom.realscene.lineupBtn")}</span>
            </button>

            <button
              type="button"
              className={`capsule-cart-toggle-btn ${isSelected ? "is-active" : ""}`}
              onClick={() => matchedProduct && onToggleProduct(matchedProduct)}
              disabled={!matchedProduct}
              title={!matchedProduct ? t("realscene.noProductForCategory") : undefined}
              aria-label={t("a11y.realscene.addPlan")}
            >
              {isSelected ? <><Check size={13} /> {t("showroom.cart.added")}</> : <><Plus size={13} /> {t("showroom.realscene.addBtn")}</>}
            </button>
          </div>
        </div>
      </div>

      <button type="button" className="mobile-nav-arrow arrow-left" onClick={handlePrevScene} aria-label={t("a11y.realscene.prevAppliance")}>
        <ChevronLeft size={22} />
      </button>
      <button type="button" className="mobile-nav-arrow arrow-right" onClick={handleNextScene} aria-label={t("a11y.realscene.nextAppliance")}>
        <ChevronRight size={22} />
      </button>

      <MobileProductModelSheet
        isOpen={isSheetOpen}
        onClose={() => setIsSheetOpen(false)}
        categoryKey={currentAppliance.id}
        categoryName={t(`showroom.dock.${currentAppliance.id}`)}
        selectedModelId={activeModel?.id ?? ""}
        products={products}
        onSelectModel={(m) => {
          const idx = models.findIndex((item) => item.id === m.id);
          if (idx !== -1) {
            onModelIndexChange(idx);
            triggerAppliedToast(m.name || t(`showroom.model.${m.id}.name`));
          }
        }}
        onAddToCart={() => matchedProduct && onToggleProduct(matchedProduct)}
        isAddedToCart={isSelected}
      />
    </div>
  );
}

