import React, { useState, useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, Plus, Check, Layers, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { Product } from "../types";
import { APPLIANCE_LINEUP, ApplianceItem } from "./ShowroomBottomApplianceBar";
import { MobileProductModelSheet } from "./MobileProductModelSheet";
import { useApplianceModels } from "../../../hooks/useApplianceModels";
import { ROOM_REAL_SCENES, MODEL_SPECIFIC_SCENES, getRealScene, getFallbackScene, resolveSceneImage, resolveProductSceneImage, resolveRoomBackground } from "./realsceneTypes";
import { resolveAnchor, getAnchoredUniformScale, isStandType, resolveUniformTarget } from "./roomAnchors";
import { formatMonthlyOrInquiry } from "@/lib/priceLabel";
import { getApplianceShape } from "@shared/applianceShape";
import { useProductZoom } from "@/hooks/useProductZoom";
import { filterAndSortInductionProducts } from "@/lib/applianceCategoryMap";
import { pickProductImage } from "@/lib/randomProductImage";
import { imageUrl } from "@/lib/productImageUrl";
import { VariantColorChips } from "./VariantColorChips";
import "./ShowroomRealsceneView.css";

export { ROOM_REAL_SCENES, MODEL_SPECIFIC_SCENES, getRealScene, getFallbackScene, resolveSceneImage };
export function AnimatePresence({ children }: { children: React.ReactNode; mode?: "wait" | "sync" }) { return <>{children}</>; }
export const motion = { div: ({ children, initial, animate, transition, className = "", style = {}, ...props }: any) => {
  const [st, setSt] = useState(() => ({ transform: initial?.x !== undefined ? `translate3d(${initial.x}px, 0, 0)` : initial?.y !== undefined ? `translate3d(0, ${initial.y}px, 0)` : "none", opacity: initial?.opacity ?? 1, transition: "none" }));
  useEffect(() => { const raf = requestAnimationFrame(() => setSt({ transform: "translate3d(0, 0, 0)", opacity: animate?.opacity ?? 1, transition: `transform ${transition?.duration || 0.22}s ease-out, opacity ${transition?.duration || 0.22}s ease-out` })); return () => cancelAnimationFrame(raf); }, [initial?.x, initial?.y, animate?.opacity, transition?.duration]);
  return <div className={className} style={{ ...style, ...st }} {...props}>{children}</div>;
}};

interface ShowroomRealsceneViewProps {
  housingTypeId?: string; currentAppliance: ApplianceItem; onSelectAppliance: (item: ApplianceItem) => void;
  products: Product[]; currentModelIndex: number; onModelIndexChange: (idx: number) => void;
  selectedIds: string[]; onToggleProduct: (product: Product) => void;
}

export function ShowroomRealsceneView({
  housingTypeId, currentAppliance, onSelectAppliance, products,
  currentModelIndex, onModelIndexChange, selectedIds, onToggleProduct,
}: ShowroomRealsceneViewProps) {
  const { t } = useI18n(), reducedMotion = useReducedMotion();
  const stageRef = useRef<HTMLDivElement | null>(null), foregroundRef = useRef<HTMLDivElement | null>(null), imgRef = useRef<HTMLImageElement | null>(null);
  const [stageBox, setStageBox] = useState(() => ({ width: typeof window !== "undefined" ? window.innerWidth : 375, height: typeof window !== "undefined" ? window.innerHeight : 812 }));
  const [containBox, setContainBox] = useState(() => ({ width: typeof window !== "undefined" ? window.innerWidth : 375, height: typeof window !== "undefined" ? window.innerHeight : 812 }));
  const [isSheetOpen, setIsSheetOpen] = useState(false), [appliedToast, setAppliedToast] = useState<string | null>(null), [failedSrc, setFailedSrc] = useState<string | null>(null), [measured, setMeasured] = useState(false);
  const [direction, setDirection] = useState<"next" | "prev" | "down">("next"), [fullLoaded, setFullLoaded] = useState(false);
  const [showSwipeHint, setShowSwipeHint] = useState(() => { try { return typeof window !== "undefined" && !sessionStorage.getItem("coway_realscene_swipe_hint_seen"); } catch { return true; } });
  const [isLandscape, setIsLandscape] = useState(() => { try { return typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(min-aspect-ratio: 1/1)").matches; } catch { return false; } });

  useEffect(() => {
    const update = () => {
      if (stageRef.current) { const r = stageRef.current.getBoundingClientRect(); if (r.width > 0 && r.height > 0) { setStageBox({ width: Math.round(r.width), height: Math.round(r.height) }); setMeasured(true); } }
      if (foregroundRef.current) { const r = foregroundRef.current.getBoundingClientRect(); if (r.width > 0 && r.height > 0) setContainBox({ width: Math.round(r.width), height: Math.round(r.height) }); }
    };
    update();
    const ro = new ResizeObserver(update);
    if (stageRef.current) ro.observe(stageRef.current);
    if (foregroundRef.current) ro.observe(foregroundRef.current);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!showSwipeHint) return;
    const timer = setTimeout(() => { setShowSwipeHint(false); try { sessionStorage.setItem("coway_realscene_swipe_hint_seen", "1"); } catch {} }, 3500);
    return () => clearTimeout(timer);
  }, [showSwipeHint]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mql = window.matchMedia("(min-aspect-ratio: 1/1)"), onChange = (e: MediaQueryListEvent) => setIsLandscape(e.matches);
    setIsLandscape(mql.matches); mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  const rawModels = useApplianceModels(currentAppliance.id, products);
  const models = currentAppliance.id === "induction" ? filterAndSortInductionProducts(rawModels) : rawModels;
  const safeIdx = Math.max(0, Math.min(Math.max(0, models.length - 1), currentModelIndex));
  const activeModel = models[safeIdx] ?? models[0];
  const activeModelName = activeModel ? ((activeModel as any).nameKey ? t((activeModel as any).nameKey) : activeModel.name) : "";
  const variants = (activeModel as any)?.variants ?? [];
  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  useEffect(() => { setSelectedVariantId((prev) => variants.some((v: any) => v.id === prev) ? prev : (variants[0]?.id || "")); }, [activeModel?.id, variants.length]);
  const selectedVariant = variants.find((v: any) => v.id === selectedVariantId) ?? variants[0];
  const completedSceneImg = resolveProductSceneImage(activeModel, selectedVariant?.id, housingTypeId);

  const stand = currentAppliance.id === "purifier-stand" || isStandType(activeModel);
  const roomBg = resolveRoomBackground(housingTypeId, currentAppliance.id, stand ? "purifier-stand" : (activeModel?.id || (activeModel as any)?.model));
  const anchor = resolveAnchor(housingTypeId, currentAppliance.id, stand);
  const isAircon = currentAppliance.id === "aircon" || currentAppliance.category === "에어컨";
  const isSurface = ["induction", "bidet", "softener", "humidifier", "food-waste"].includes(currentAppliance.id) || (currentAppliance.id === "purifier" && !stand);

  const candidate = pickProductImage(activeModel?.category || currentAppliance.id, { modelCode: selectedVariant?.modelCode || activeModel?.model || activeModel?.id, preferColor: selectedVariant?.colorName, size: "full" });
  const rawNukki = selectedVariant?.imageUrl || selectedVariant?.thumbUrl || candidate?.full || activeModel?.image || "";
  const fullSrc = failedSrc ? getFallbackScene(currentAppliance.id) : (imageUrl(rawNukki, "full") || getFallbackScene(currentAppliance.id));
  const thumbSrc = failedSrc ? getFallbackScene(currentAppliance.id) : (imageUrl(rawNukki, "thumb") || getFallbackScene(currentAppliance.id));
  useEffect(() => { if (imgRef.current?.complete && imgRef.current?.naturalWidth > 0) setFullLoaded(true); else setFullLoaded(false); }, [fullSrc]);

  const handleImgError = () => setFailedSrc(fullSrc);
  const currentIndexInLineup = APPLIANCE_LINEUP.findIndex((a) => a.id === currentAppliance.id), totalCount = APPLIANCE_LINEUP.length;
  const triggerAppliedToast = (name: string) => { setAppliedToast(name); setTimeout(() => setAppliedToast(null), 2000); };
  const handleNavScene = (dir: "prev" | "next") => {
    setDirection(dir);
    const item = APPLIANCE_LINEUP[(currentIndexInLineup + (dir === "prev" ? -1 : 1) + totalCount) % totalCount];
    if (item) { onSelectAppliance(item); onModelIndexChange(0); }
  };
  const applianceShape = getApplianceShape(currentAppliance.category || currentAppliance.id);
  const targetW = isLandscape ? containBox.width : stageBox.width, targetH = isLandscape ? containBox.height : stageBox.height;
  const uniform = getAnchoredUniformScale(rawNukki || fullSrc, targetW, resolveUniformTarget(currentAppliance.id), targetH);
  const halfW = (uniform.contentWidth || uniform.width) / 2;
  const renderCenterX = measured && targetW > 0 ? (Math.max(halfW, Math.min(targetW - halfW, (anchor.centerX / 100) * targetW)) / targetW) * 100 : anchor.centerX;

  const { resetZoom, isZoomed, committedScale, wrapperProps } = useProductZoom({
    resetKey: `${currentAppliance.id}_${safeIdx}`,
    onSwipeLeft: () => handleNavScene("next"), onSwipeRight: () => handleNavScene("prev"), onSwipeUp: () => setIsSheetOpen(true),
    onSwipeDown: () => {
      if (models.length <= 1) return;
      setDirection("down"); const nextIdx = (safeIdx + 1) % models.length; onModelIndexChange(nextIdx);
      const nextM = models[nextIdx]; if (nextM) triggerAppliedToast((nextM as any).nameKey ? t((nextM as any).nameKey) : (nextM.name || nextM.id));
    },
  });

  const displayStyle = { ...uniform.style, width: `${Math.round(uniform.width * committedScale)}px`, height: `${Math.round(uniform.height * committedScale)}px` };

  const matchedProduct = products.find((p) => p.category === currentAppliance.category || p.room === currentAppliance.room) ?? null;
  const isSelected = matchedProduct ? selectedIds.includes(matchedProduct.id) : false;

  return (
    <div ref={stageRef} data-testid="realscene-stage" className="realscene-mobile-stage realscene">
      <AnimatePresence mode="wait">
        <motion.div
          key={currentAppliance.id} className="realscene-motion-wrapper w-full h-full"
          initial={reducedMotion ? { opacity: 0 } : direction === "down" ? { y: 24, opacity: 0 } : { x: direction === "next" ? 60 : -60, opacity: 0 }}
          animate={{ x: 0, y: 0, opacity: 1 }} transition={{ duration: reducedMotion ? 0 : 0.22, ease: "easeOut" }}
          exit={reducedMotion ? { opacity: 0 } : direction === "down" ? { y: -24, opacity: 0 } : { x: direction === "next" ? -60 : 60, opacity: 0 }}
        >
          <div className="mobile-scene-bg-wrap">
            {completedSceneImg ? (
              <div {...wrapperProps} className="realscene-zoom-wrapper is-completed-scene">
                <img src={completedSceneImg} alt={activeModelName || t(`showroom.realscene.${currentAppliance.id}.title`)} className="realscene-completed-scene-img" draggable={false} />
              </div>
            ) : (
              <>
                {isLandscape && <img className="realscene-room-bg-blur" src={roomBg.src} srcSet={roomBg.srcSet} alt="" draggable={false} />}
                <div ref={foregroundRef} className="realscene-foreground-stage">
                  <img className="realscene-room-bg" src={roomBg.src} srcSet={roomBg.srcSet} alt="" draggable={false} />
                  <div className="realscene-room-top-gradient" />
                  <div className="realscene-nukki-stage" style={{ left: `${renderCenterX}%`, bottom: `${100 - anchor.bottomY}%`, transform: "translateX(-50%)" }}>
                    <div {...wrapperProps} className="realscene-zoom-wrapper">
                      <picture className="realscene-product-picture">
                        {!fullLoaded && thumbSrc && <img src={thumbSrc} alt="" className={`realscene-product-img realscene-product-placeholder is-${applianceShape}`} style={{ ...displayStyle, filter: "blur(6px)", position: "absolute" }} aria-hidden="true" draggable={false} />}
                        <img ref={imgRef} src={fullSrc} decoding="async" alt={activeModelName || t(`showroom.realscene.${currentAppliance.id}.title`)} className={`realscene-product-img mobile-scene-bg-img is-${applianceShape}`} style={displayStyle} onLoad={() => setFullLoaded(true)} onError={handleImgError} draggable={false} />
                        {!isAircon && <div className={`realscene-floor-shadow ${isSurface ? "is-surface" : ""}`} />}
                      </picture>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
      <button type="button" className={`realscene-zoom-reset-btn ${isZoomed ? "is-visible" : "sr-only"}`} onClick={resetZoom} aria-label="1:1" style={{ minWidth: 44, minHeight: 44 }}>1:1</button>
      {(showSwipeHint || appliedToast) && (
        <div className={`mobile-swipe-hint-pill ${appliedToast ? "toast-applied" : ""}`}><Sparkles size={11} /><span>{appliedToast ? t("showroom.realscene.toastApplied", { model: appliedToast }) : t("showroom.realscene.swipeHint")}</span></div>
      )}
      {!isSheetOpen && (
        <div className="mobile-slim-capsule-anchor">
          {variants.length > 0 && (
            <div className="realscene-variants-bar mb-2 flex justify-center pointer-events-auto">
              <VariantColorChips variants={variants} selectedVariantId={selectedVariant?.id} onSelectVariant={(vid) => setSelectedVariantId(vid)} />
            </div>
          )}
          <div className="slim-floating-capsule-bar">
            <button type="button" className="capsule-info-toggle-btn" onClick={() => setIsSheetOpen(true)}>
              <span className="capsule-name">{activeModelName}</span>
              <span className="capsule-price">{formatMonthlyOrInquiry(activeModel?.monthlyFee, t)}</span>
            </button>
            <div className="capsule-actions-row">
              <button type="button" className="capsule-models-btn" onClick={() => setIsSheetOpen(true)} aria-label={t("a11y.realscene.lineup")}><Layers size={13} /><span>{t("showroom.realscene.lineupBtn")}</span></button>
              <button type="button" className={`capsule-cart-toggle-btn ${isSelected ? "is-active" : ""}`} onClick={() => matchedProduct && onToggleProduct(matchedProduct)} disabled={!matchedProduct} title={!matchedProduct ? t("realscene.noProductForCategory") : undefined} aria-label={t("a11y.realscene.addPlan")}>{isSelected ? <><Check size={13} /> {t("showroom.cart.added")}</> : <><Plus size={13} /> {t("showroom.realscene.addBtn")}</>}</button>
            </div>
          </div>
        </div>
      )}
      <button type="button" className="mobile-nav-arrow arrow-left" onClick={() => handleNavScene("prev")} aria-label={t("a11y.realscene.prevAppliance")}><ChevronLeft size={22} /></button>
      <button type="button" className="mobile-nav-arrow arrow-right" onClick={() => handleNavScene("next")} aria-label={t("a11y.realscene.nextAppliance")}><ChevronRight size={22} /></button>
      <MobileProductModelSheet
        isOpen={isSheetOpen} onClose={() => setIsSheetOpen(false)} categoryKey={currentAppliance.id}
        categoryName={t(`showroom.dock.${currentAppliance.id}`)} selectedModelId={activeModel?.id ?? ""} products={products}
        onSelectModel={(m) => {
          const idx = models.findIndex((item) => item.id === m.id);
          if (idx !== -1) { onModelIndexChange(idx); if (m.selectedVariantId) setSelectedVariantId(m.selectedVariantId); triggerAppliedToast(m.name || t(`showroom.model.${m.id}.name`)); }
        }}
        onAddToCart={() => matchedProduct && onToggleProduct(matchedProduct)} isAddedToCart={isSelected}
      />
    </div>
  );
}
