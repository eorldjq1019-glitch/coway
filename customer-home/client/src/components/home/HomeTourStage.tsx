import React, { type CSSProperties } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, ChevronRight, Plus, Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { Product, Scene, formatRentalPrice } from "./types";
import { type SpatialDirection } from "@/lib/spatialNavigation";
import { useI18n } from "@/lib/i18n/useI18n";
import { CATEGORY_KEY } from "@/lib/i18n/categoryMapping";
import { resolveProductText } from "@/lib/i18n/resolveProductText";

interface HomeTourStageProps {
  currentScene: Scene;
  roomProducts: Product[];
  selectedIds: string[];
  focusProductId: string | null;
  term: string;
  scenePan: { x: number; y: number };
  scenePanLimits: { x: number; y: number };
  sceneImageReady: boolean;
  isScenePanning: boolean;
  markerFrame: { left: number; top: number; width: number; height: number };
  isMobileViewport: boolean;
  sceneMotion: any;
  nextConnection: string;
  showExteriorHints: boolean;
  onBeginScenePan: (e: React.PointerEvent<HTMLElement>) => void;
  onUpdateScenePan: (e: React.PointerEvent<HTMLElement>) => void;
  onEndScenePan: () => void;
  onOpenProduct: (product: Product) => void;
  onFocusProduct: (id: string) => void;
  onMoveRoom: (target: "bedroom" | "bathroom" | "kitchen" | "living") => void;
  onMoveSpatially: (direction: SpatialDirection) => void;
  onOpenRoomSheet: () => void;
}

export function HomeTourStage({
  currentScene, roomProducts, selectedIds, focusProductId, term, scenePan, scenePanLimits,
  sceneImageReady, isScenePanning, markerFrame, isMobileViewport, sceneMotion, nextConnection,
  showExteriorHints, onBeginScenePan, onUpdateScenePan, onEndScenePan, onOpenProduct,
  onFocusProduct, onMoveRoom, onMoveSpatially, onOpenRoomSheet,
}: HomeTourStageProps) {
  const { t, lang } = useI18n();

  const spatialActions = (() => {
    const actions: Array<{ direction: SpatialDirection; label: string; hint: string }> = [];
    const getSpatialAction = (dir: SpatialDirection) => ({
      direction: dir,
      label: t(`spatial.${currentScene.id}.${dir}.label`),
      hint: t(`spatial.${currentScene.id}.${dir}.hint`),
    });

    if (currentScene.id === "exterior") actions.push(getSpatialAction("down"));
    if (currentScene.id === "entry") actions.push(getSpatialAction("up"), getSpatialAction("down"));
    if (currentScene.id === "living") actions.push(getSpatialAction("left"), getSpatialAction("right"), getSpatialAction("down"));
    if (currentScene.id === "bedroom") actions.push(getSpatialAction("right"));
    if (currentScene.id === "bathroom") actions.push(getSpatialAction("left"), getSpatialAction("right"));
    if (currentScene.id === "kitchen") actions.push(getSpatialAction("left"), getSpatialAction("up"));
    return actions;
  })();

  const spatialIcon = (direction: SpatialDirection) => {
    if (direction === "left") return <ArrowLeft size={19} />;
    if (direction === "right") return <ArrowRight size={19} />;
    if (direction === "up") return <ArrowUp size={19} />;
    return <ArrowDown size={19} />;
  };

  const sceneLabel = t(`scene.${currentScene.id}.label`);
  const sceneTitle = t(`scene.${currentScene.id}.title`);
  const sceneDesc = t(`scene.${currentScene.id}.description`);

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.section
        key={currentScene.id}
        className={`scene-frame scene-${currentScene.id} ${roomProducts.length ? "has-markers" : ""} ${isScenePanning ? "is-scene-panning" : ""}`}
        initial={sceneMotion.initial}
        animate={sceneMotion.animate}
        exit={sceneMotion.exit}
        transition={sceneMotion.transition}
        onPointerDown={onBeginScenePan}
        onPointerMove={onUpdateScenePan}
        onPointerUp={onEndScenePan}
        onPointerCancel={onEndScenePan}
        onLostPointerCapture={onEndScenePan}
      >
        <div
          className="scene-image"
          style={{
            backgroundImage: `url(${currentScene.image})`,
            backgroundPosition: `calc(50% + ${scenePan.x}px) calc(50% + ${scenePan.y}px)`,
          }}
        />
        {(scenePanLimits.x > 2 || scenePanLimits.y > 2) && (
          <span className="scene-pan-hint" aria-hidden="true"><b>↔</b> {t("homeTour.dragHint")}</span>
        )}
        {!sceneImageReady && (
          <div className="scene-loading" role="status" aria-live="polite">
            <span className="scene-loading-spinner" aria-hidden="true" />
            <span>{t("homeTour.loadingNextSpace")}</span>
          </div>
        )}
        <div className="scene-wash" aria-hidden="true" />
        <div className="frame-corner corner-top" aria-hidden="true" />
        <div className="frame-corner corner-bottom" aria-hidden="true" />

        <div className="scene-copy">
          <p className="scene-eyebrow"><span>{currentScene.number}</span> {sceneLabel}</p>
          <h1>{sceneTitle.split("\n").map((line) => <span key={line}>{line}</span>)}</h1>
          <p className="scene-description">{sceneDesc}</p>
          <p className="scene-route-copy"><span>{currentScene.number} / {sceneLabel}</span><i>→</i><strong>{nextConnection}</strong></p>
          <p className="mobile-gesture-hint">{currentScene.direction === "vertical" ? t("homeTour.verticalNavHint") : t("homeTour.horizontalNavHint")}</p>
          <p className="keyboard-gesture-hint"><kbd>← ↑ ↓ →</kbd><span>{t("homeTour.kbdRoomNav")}</span><kbd>Home</kbd><span>{t("homeTour.kbdHome")}</span><kbd>Esc</kbd><span>{t("homeTour.kbdClose")}</span></p>
        </div>

        {currentScene.id === "exterior" && showExteriorHints && (
          <>
            <button className="threshold-discovery" onClick={() => onMoveRoom("living")} aria-label={t("a11y.homeTour.discoverIndoor")}>
              <span className="threshold-pulse" aria-hidden="true"><i /></span>
              <span><small>{t("homeTour.discoveredIndoors")}</small><b>{t("homeTour.livingAirCare")}</b></span>
            </button>
            <button className="arrival-hint" onClick={() => onMoveRoom("living")} aria-label={t("a11y.homeTour.exploreLiving")}>
              <span className="arrival-pulse" aria-hidden="true"><i /></span>
              <span><small>{t("homeTour.discoveredNextSpace")}</small><b>{t("homeTour.livingApplianceCount")}</b></span>
              <ArrowUpRight size={16} />
            </button>
          </>
        )}

        {roomProducts.length > 0 && (
          <div
            className="appliance-stage"
            style={{
              left: `${markerFrame.left + scenePan.x}px`,
              top: `${markerFrame.top + scenePan.y}px`,
              width: `${markerFrame.width}px`,
              height: `${markerFrame.height}px`,
            }}
            aria-label={t("a11y.homeTour.rentalApplianceScene", { scene: sceneLabel })}
          >
            {roomProducts.map((product) => {
              const isSelected = selectedIds.includes(product.id);
              const left = isMobileViewport && product.position.mobileLeft ? product.position.mobileLeft : product.position.left;
              const top = isMobileViewport && product.position.mobileTop ? product.position.mobileTop : product.position.top;
              const positionStyle = {
                left,
                top,
                "--product-size": product.size,
              } as CSSProperties;
              const productName = resolveProductText(product, lang, "name");
              const productCategory = t(`product.category.${CATEGORY_KEY[product.category] ?? product.category}`, { defaultValue: product.category });
              const spec1 = resolveProductText(product, lang, "spec1");
              const spec2 = resolveProductText(product, lang, "spec2");
              const tagLabel = product.placementLabel ?? productCategory;
              return (
                <button
                  key={product.id}
                  className={`appliance-card appliance-${product.id} ${isSelected ? "selected" : ""} ${focusProductId === product.id ? "focused" : ""}`}
                  style={positionStyle}
                  onClick={() => onOpenProduct(product)}
                  onFocus={() => onFocusProduct(product.id)}
                  aria-label={t("a11y.homeTour.viewProductDetail", { name: productName, selected: isSelected ? t("a11y.homeTour.inPlanSuffix") : "" })}
                >
                  <img src={product.image} alt="" className="appliance-image" />
                  <span className="appliance-marker"><Plus size={14} strokeWidth={2.7} /></span>
                  <span className="appliance-category-tag">{tagLabel}</span>
                  <span className="product-tooltip">
                    <span className="tooltip-title"><b>{productCategory}</b><strong>{productName}</strong></span>
                    <span className="tooltip-spec"><i />{spec1}</span>
                    <span className="tooltip-spec"><i />{spec2}</span>
                    <span className="tooltip-price"><small>{t("homeTour.estimatedMonthlyFee")}</small><b>{formatRentalPrice(product, term, t)}</b></span>
                    <span className="tooltip-action">{isSelected ? t("homeTour.deselect") : t("homeTour.addToPlan")} <ArrowUpRight size={13} /></span>
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <nav className="spatial-nav" aria-label={t("a11y.homeTour.spatialNav")}>
          {spatialActions.map((action) => (
            <button
              key={action.direction}
              className={`spatial-link spatial-link-${action.direction}`}
              onClick={() => onMoveSpatially(action.direction)}
              aria-label={t("a11y.homeTour.moveDirection", { label: action.label })}
            >
              <span className="spatial-link-icon">{spatialIcon(action.direction)}</span>
              <span className="spatial-link-copy"><small>{action.hint}</small><b>{action.label}</b></span>
            </button>
          ))}
          {spatialActions.some((action) => action.direction === "left" || action.direction === "right") && (
            <span className="spatial-swipe-hint" aria-hidden="true"><i /><span>SWIPE</span><i /></span>
          )}
        </nav>

        {roomProducts.length > 0 && (
          <button className="mobile-room-products" onClick={onOpenRoomSheet}>
            <Sparkles size={15} /> {t("homeTour.roomApplianceCount", { count: roomProducts.length })} <ChevronRight size={15} />
          </button>
        )}
      </motion.section>
    </AnimatePresence>
  );
}
