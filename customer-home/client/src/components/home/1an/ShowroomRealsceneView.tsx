import React, { useState, useRef, useEffect } from "react";
import { ChevronLeft, ChevronRight, Plus, Check, Layers, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { useReducedMotion } from "@/hooks/useReducedMotion";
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

export function AnimatePresence({ children }: { children: React.ReactNode; mode?: "wait" | "sync" }) { return <>{children}</>; }
export const motion = {
  div: ({ children, initial, animate, transition, className = "", style = {}, ...props }: any) => {
    const [st, setSt] = useState(() => ({
      transform: initial?.x !== undefined ? `translate3d(${initial.x}px, 0, 0)` : initial?.y !== undefined ? `translate3d(0, ${initial.y}px, 0)` : "none",
      opacity: initial?.opacity ?? 1, transition: "none",
    }));
    useEffect(() => {
      const raf = requestAnimationFrame(() => setSt({
        transform: "translate3d(0, 0, 0)", opacity: animate?.opacity ?? 1,
        transition: `transform ${transition?.duration || 0.22}s ease-out, opacity ${transition?.duration || 0.22}s ease-out`,
      }));
      return () => cancelAnimationFrame(raf);
    }, [initial?.x, initial?.y, animate?.opacity, transition?.duration]);
    return <div className={className} style={{ ...style, ...st }} {...props}>{children}</div>;
  },
};

interface ShowroomRealsceneViewProps {
  housingTypeId?: string; currentAppliance: ApplianceItem; onSelectAppliance: (item: ApplianceItem) => void;
  products: Product[]; currentModelIndex: number; onModelIndexChange: (idx: number) => void;
  selectedIds: string[]; onToggleProduct: (product: Product) => void;
}

export function ShowroomRealsceneView({
  housingTypeId, currentAppliance, onSelectAppliance, products,
  currentModelIndex, onModelIndexChange, selectedIds, onToggleProduct,
}: ShowroomRealsceneViewProps) {
  const { t } = useI18n();
  const reducedMotion = useReducedMotion();
  const gpu = useGpuDetector();
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [appliedToast, setAppliedToast] = useState<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [direction, setDirection] = useState<"next" | "prev" | "down">("next");
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const models = useApplianceModels(currentAppliance.id, products);
  const safeIdx = Math.max(0, Math.min(Math.max(0, models.length - 1), currentModelIndex));
  const activeModel = models[safeIdx] ?? models[0];
  const activeModelName = activeModel ? ((activeModel as any).nameKey ? t((activeModel as any).nameKey) : activeModel.name) : "";

  const primarySceneImg = resolveProductSceneImage(activeModel, (activeModel as any)?.selectedVariantId, housingTypeId);
  const activeSceneImg = failedSrc === primarySceneImg ? getFallbackScene(currentAppliance.id) : primarySceneImg;
  const handleImgError = () => setFailedSrc(primarySceneImg);

  const currentIndexInLineup = APPLIANCE_LINEUP.findIndex((a) => a.id === currentAppliance.id);
  const totalCount = APPLIANCE_LINEUP.length;

  useEffect(() => {
    const prev = APPLIANCE_LINEUP[(currentIndexInLineup - 1 + totalCount) % totalCount];
    const next = APPLIANCE_LINEUP[(currentIndexInLineup + 1) % totalCount];
    if (prev) new Image().src = resolveSceneImage(housingTypeId, prev.id);
    if (next) new Image().src = resolveSceneImage(housingTypeId, next.id);
  }, [currentIndexInLineup, housingTypeId, totalCount]);

  const triggerAppliedToast = (name: string) => {
    setAppliedToast(name);
    setTimeout(() => setAppliedToast(null), 2000);
  };

  const handleNavScene = (dir: "prev" | "next") => {
    setDirection(dir);
    const item = APPLIANCE_LINEUP[(currentIndexInLineup + (dir === "prev" ? -1 : 1) + totalCount) % totalCount];
    if (item) { onSelectAppliance(item); onModelIndexChange(0); }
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
      handleNavScene(dx < 0 ? "next" : "prev");
    } else if (Math.abs(dy) > 40) {
      if (dy < 0) {
        setIsSheetOpen(true);
      } else if (models.length > 1) {
        setDirection("down");
        const nextIdx = (safeIdx + 1) % models.length;
        onModelIndexChange(nextIdx);
        const nextM = models[nextIdx];
        if (nextM) triggerAppliedToast((nextM as any).nameKey ? t((nextM as any).nameKey) : (nextM.name || nextM.id));
      }
    }
  };

  const categoryProducts = products.filter((p) => p.category === currentAppliance.category || p.room === currentAppliance.room);
  const matchedProduct = categoryProducts[0] ?? null;
  const isSelected = matchedProduct ? selectedIds.includes(matchedProduct.id) : false;

  return (
    <div
      className={`realscene-mobile-stage realscene ${gpu.isLowEndDevice ? "is-low-end" : ""}`}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={currentAppliance.id}
          initial={reducedMotion ? { opacity: 0 } : direction === "down" ? { y: 24, opacity: 0 } : { x: direction === "next" ? 60 : -60, opacity: 0 }}
          animate={{ x: 0, y: 0, opacity: 1 }}
          exit={reducedMotion ? { opacity: 0 } : direction === "down" ? { y: -24, opacity: 0 } : { x: direction === "next" ? -60 : 60, opacity: 0 }}
          transition={{ duration: reducedMotion ? 0.12 : 0.22, ease: "easeOut" }}
          className="realscene-motion-wrapper w-full h-full"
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
        </motion.div>
      </AnimatePresence>

      <div className={`mobile-swipe-hint-pill ${appliedToast ? "toast-applied" : ""}`}>
        <Sparkles size={11} />
        <span>{appliedToast ? t("showroom.realscene.toastApplied", { model: appliedToast }) : t("showroom.realscene.swipeHint")}</span>
      </div>

      {!isSheetOpen && (
        <div className="mobile-slim-capsule-anchor">
          <div className="slim-floating-capsule-bar">
            <button type="button" className="capsule-info-toggle-btn" onClick={() => setIsSheetOpen(true)}>
              <span className="capsule-name">{activeModelName}</span>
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
      )}

      <button type="button" className="mobile-nav-arrow arrow-left" onClick={() => handleNavScene("prev")} aria-label={t("a11y.realscene.prevAppliance")}><ChevronLeft size={22} /></button>
      <button type="button" className="mobile-nav-arrow arrow-right" onClick={() => handleNavScene("next")} aria-label={t("a11y.realscene.nextAppliance")}><ChevronRight size={22} /></button>

      <MobileProductModelSheet
        isOpen={isSheetOpen}
        onClose={() => setIsSheetOpen(false)}
        categoryKey={currentAppliance.id}
        categoryName={t(`showroom.dock.${currentAppliance.id}`)}
        selectedModelId={activeModel?.id ?? ""}
        products={products}
        onSelectModel={(m) => {
          const idx = models.findIndex((item) => item.id === m.id);
          if (idx !== -1) { onModelIndexChange(idx); triggerAppliedToast(m.name || t(`showroom.model.${m.id}.name`)); }
        }}
        onAddToCart={() => matchedProduct && onToggleProduct(matchedProduct)}
        isAddedToCart={isSelected}
      />
    </div>
  );
}

