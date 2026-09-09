import React, { useState, useEffect, useMemo, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { Product } from "../types";
import { APPLIANCE_LINEUP, ApplianceItem } from "./ShowroomBottomApplianceBar";
import { MobileProductModelSheet } from "./MobileProductModelSheet";
import { useApplianceModels } from "../../../hooks/useApplianceModels";
import { ROOM_REAL_SCENES, MODEL_SPECIFIC_SCENES, getRealScene, getFallbackScene, resolveSceneImage, resolveProductSceneImage, resolveRoomBackground } from "./realsceneTypes";
import { resolveAnchor, resolveAnchorWithOverrides, getAnchoredUniformScale, isStandType, resolveUniformTarget } from "./roomAnchors";
import { clampSizeScale } from "@shared/sceneAnchorTypes";
import { useProductNudge } from "./useProductNudge";
import { useSceneAnchorOverrides } from "./useSceneAnchorOverrides";
import { useRealsceneStage } from "./useRealsceneStage";
import { RealsceneCapsuleBar } from "./RealsceneCapsuleBar";
import { RealsceneProductLayer } from "./RealsceneProductLayer";
import { getApplianceShape } from "@shared/applianceShape";
import { useProductZoom } from "@/hooks/useProductZoom";
import { filterAndSortInductionProducts } from "@/lib/applianceCategoryMap";
import { pickProductImage } from "@/lib/randomProductImage";
import { imageUrl } from "@/lib/productImageUrl";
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
  const imgRef = useRef<HTMLImageElement | null>(null);
  const { stageRef, foregroundRef, stageBox, containBox, measured, showSwipeHint, isLandscape } = useRealsceneStage();
  const [isSheetOpen, setIsSheetOpen] = useState(false), [appliedToast, setAppliedToast] = useState<string | null>(null), [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [direction, setDirection] = useState<"next" | "prev" | "down">("next"), [fullLoaded, setFullLoaded] = useState(false);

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
  // 관리자에서 저장한 앵커가 있으면 그것을 쓰고, 없으면 코드 상수를 쓴다.
  const anchorOverrides = useSceneAnchorOverrides();
  const anchor = resolveAnchorWithOverrides(anchorOverrides, housingTypeId, currentAppliance.id, stand);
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
  // 누끼마다 여백이 달라 같은 규칙에서도 커 보이거나 작아 보인다.
  // 제품별 배율(sizeScale)로 그 편차만 보정한다. 위치는 앵커가 정한다.
  const productSizeScale = clampSizeScale((selectedVariant as any)?.sizeScale ?? (activeModel as any)?.sizeScale ?? (currentAppliance as any)?.sizeScale);
  const baseTarget = resolveUniformTarget(currentAppliance.id);
  const scaledTarget = { ...baseTarget, pct: baseTarget.pct * productSizeScale };
  const uniform = getAnchoredUniformScale(rawNukki || fullSrc, targetW, scaledTarget, targetH);
  const halfW = (uniform.contentWidth || uniform.width) / 2;
  // 확대 중에는 끌기가 화면 이동과 겹치므로 제품 이동을 막는다.
  const [zoomActive, setZoomActive] = useState(false);
  // 고객이 조금씩 옮길 수 있게 하되, 배경(주거형·카테고리)이 바뀌면 제자리로 돌아온다.
  const nudgeResetKey = `${housingTypeId}_${currentAppliance.id}_${stand ? "stand" : "base"}`;
  const nudger = useProductNudge({ resetKey: nudgeResetKey, stageWidth: targetW, stageHeight: targetH, enabled: !zoomActive });
  const anchorCenterX = anchor.centerX + nudger.nudge.dx;
  const anchorBottomY = anchor.bottomY - nudger.nudge.dy;
  const renderCenterX = measured && targetW > 0 ? (Math.max(halfW, Math.min(targetW - halfW, (anchorCenterX / 100) * targetW)) / targetW) * 100 : anchorCenterX;

  const { resetZoom, isZoomed, committedScale, wrapperProps } = useProductZoom({
    resetKey: `${currentAppliance.id}_${safeIdx}`,
    onSwipeLeft: () => handleNavScene("next"), onSwipeRight: () => handleNavScene("prev"), onSwipeUp: () => setIsSheetOpen(true),
    onSwipeDown: () => {
      if (models.length <= 1) return;
      setDirection("down"); const nextIdx = (safeIdx + 1) % models.length; onModelIndexChange(nextIdx);
      const nextM = models[nextIdx]; if (nextM) triggerAppliedToast((nextM as any).nameKey ? t((nextM as any).nameKey) : (nextM.name || nextM.id));
    },
  });

  // 확대 상태를 위쪽 이동 훅에 알린다(훅 선언 순서 때문에 상태를 거쳐 전달한다).
  useEffect(() => { setZoomActive(isZoomed); }, [isZoomed]);

  const displayStyle = { ...uniform.style, width: `${Math.round(uniform.width * committedScale)}px`, height: `${Math.round(uniform.height * committedScale)}px` };

  // 담기는 상품 = 화면에 보이는 모델(activeModel). 예전엔 카테고리/방이 먼저 맞는 다른 모델이 담겼고, 모델시트가 넘긴 인자도 무시했다.
  const matchedProduct = activeModel ? (products.find((p) => p.id === activeModel.id) ?? null) : null;
  const isSelected = matchedProduct ? selectedIds.includes(matchedProduct.id) : false;
  const addToCart = (item?: { id?: string }) => { const target = (item?.id ? products.find((p) => p.id === item.id) : null) ?? matchedProduct; if (target) onToggleProduct(target); };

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
                  <RealsceneProductLayer
                    centerX={renderCenterX}
                    bottomY={anchorBottomY}
                    dragging={nudger.dragging}
                    draggable={!isZoomed}
                    onPointerDown={nudger.onPointerDown}
                    onPointerMove={nudger.onPointerMove}
                    onPointerEnd={nudger.endDrag}
                    wrapperProps={wrapperProps as any}
                    displayStyle={displayStyle as any}
                    fullSrc={fullSrc}
                    thumbSrc={thumbSrc}
                    fullLoaded={fullLoaded}
                    onFullLoad={() => setFullLoaded(true)}
                    onImgError={handleImgError}
                    imgRef={imgRef}
                    altText={activeModelName || t(`showroom.realscene.${currentAppliance.id}.title`)}
                    applianceShape={applianceShape}
                    showFloorShadow={!isAircon}
                    surfaceShadow={isSurface}
                  />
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
        <RealsceneCapsuleBar
          variants={variants}
          selectedVariantId={selectedVariant?.id}
          onSelectVariant={(vid) => setSelectedVariantId(vid)}
          activeModelName={activeModelName}
          monthlyFee={activeModel?.monthlyFee}
          isSelected={isSelected}
          canAdd={Boolean(matchedProduct)}
          onOpenSheet={() => setIsSheetOpen(true)}
          onToggleCart={() => addToCart()}
          t={t as any}
        />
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
        onAddToCart={(item) => addToCart(item)} isAddedToCart={isSelected}
      />
    </div>
  );
}
