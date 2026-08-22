import React, { type CSSProperties } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, ChevronRight, Plus, Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { Product, Scene, formatRentalPrice } from "./types";
import { type SpatialDirection } from "@/lib/spatialNavigation";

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
  onToggleProduct: (product: Product) => void;
  onFocusProduct: (id: string) => void;
  onMoveRoom: (target: "bedroom" | "bathroom" | "kitchen" | "living") => void;
  onMoveSpatially: (direction: SpatialDirection) => void;
  onOpenRoomSheet: () => void;
}

export function HomeTourStage({
  currentScene, roomProducts, selectedIds, focusProductId, term, scenePan, scenePanLimits,
  sceneImageReady, isScenePanning, markerFrame, isMobileViewport, sceneMotion, nextConnection,
  showExteriorHints, onBeginScenePan, onUpdateScenePan, onEndScenePan, onToggleProduct,
  onFocusProduct, onMoveRoom, onMoveSpatially, onOpenRoomSheet,
}: HomeTourStageProps) {
  const spatialActions = (() => {
    const actions: Array<{ direction: SpatialDirection; label: string; hint: string }> = [];
    if (currentScene.id === "exterior") actions.push({ direction: "down", label: "현관", hint: "문 안으로" });
    if (currentScene.id === "entry") actions.push({ direction: "up", label: "외관", hint: "다시 보기" }, { direction: "down", label: "확장 거실", hint: "다음 공간" });
    if (currentScene.id === "living") actions.push({ direction: "left", label: "큰방", hint: "휴식 공간" }, { direction: "right", label: "욕실", hint: "케어 공간" }, { direction: "down", label: "주방", hint: "물·조리" });
    if (currentScene.id === "bedroom") actions.push({ direction: "right", label: "확장 거실", hint: "거실로" });
    if (currentScene.id === "bathroom") actions.push({ direction: "left", label: "확장 거실", hint: "거실로" }, { direction: "right", label: "주방", hint: "물·조리" });
    if (currentScene.id === "kitchen") actions.push({ direction: "left", label: "욕실", hint: "케어 공간" }, { direction: "up", label: "확장 거실", hint: "거실로" });
    return actions;
  })();

  const spatialIcon = (direction: SpatialDirection) => {
    if (direction === "left") return <ArrowLeft size={19} />;
    if (direction === "right") return <ArrowRight size={19} />;
    if (direction === "up") return <ArrowUp size={19} />;
    return <ArrowDown size={19} />;
  };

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
          <span className="scene-pan-hint" aria-hidden="true"><b>↔</b> 빈 곳을 드래그해 주변 보기</span>
        )}
        {!sceneImageReady && (
          <div className="scene-loading" role="status" aria-live="polite">
            <span className="scene-loading-spinner" aria-hidden="true" />
            <span>다음 공간을 준비하고 있어요</span>
          </div>
        )}
        <div className="scene-wash" aria-hidden="true" />
        <div className="frame-corner corner-top" aria-hidden="true" />
        <div className="frame-corner corner-bottom" aria-hidden="true" />

        <div className="scene-copy">
          <p className="scene-eyebrow"><span>{currentScene.number}</span> {currentScene.label}</p>
          <h1>{currentScene.title.split("\n").map((line) => <span key={line}>{line}</span>)}</h1>
          <p className="scene-description">{currentScene.description}</p>
          <p className="scene-route-copy"><span>{currentScene.number} / {currentScene.label}</span><i>→</i><strong>{nextConnection}</strong></p>
          <p className="mobile-gesture-hint">{currentScene.direction === "vertical" ? "화살표를 누르거나 위·아래로 밀어 이동" : "화면 가장자리 화살표 또는 좌·우로 밀어 이동"}</p>
          <p className="keyboard-gesture-hint"><kbd>← ↑ ↓ →</kbd><span>방 이동</span><kbd>Home</kbd><span>처음으로</span><kbd>Esc</kbd><span>닫기</span></p>
        </div>

        {currentScene.id === "exterior" && showExteriorHints && (
          <>
            <button className="threshold-discovery" onClick={() => onMoveRoom("living")} aria-label="실내 거실의 렌탈 가전 발견하기">
              <span className="threshold-pulse" aria-hidden="true"><i /></span>
              <span><small>실내에서 발견</small><b>거실 공기 케어</b></span>
            </button>
            <button className="arrival-hint" onClick={() => onMoveRoom("living")} aria-label="확장 거실의 제품 둘러보기">
              <span className="arrival-pulse" aria-hidden="true"><i /></span>
              <span><small>다음 공간의 발견</small><b>거실 렌탈 가전 03</b></span>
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
            aria-label={`${currentScene.label} 렌탈 제품`}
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
              return (
                <button
                  key={product.id}
                  className={`appliance-card appliance-${product.id} ${isSelected ? "selected" : ""} ${focusProductId === product.id ? "focused" : ""}`}
                  style={positionStyle}
                  onClick={() => onToggleProduct(product)}
                  onFocus={() => onFocusProduct(product.id)}
                  aria-pressed={isSelected}
                  aria-label={`${product.name}: ${isSelected ? "선택 해제" : "렌탈 플랜에 담기"}`}
                >
                  <img src={product.image} alt="" className="appliance-image" />
                  <span className="appliance-marker"><Plus size={14} strokeWidth={2.7} /></span>
                  <span className="appliance-category-tag">{product.placementLabel ?? product.category}</span>
                  <span className="product-tooltip">
                    <span className="tooltip-title"><b>{product.category}</b><strong>{product.name}</strong></span>
                    <span className="tooltip-spec"><i />{product.specs[0]}</span>
                    <span className="tooltip-spec"><i />{product.specs[1]}</span>
                    <span className="tooltip-price"><small>예상 월 렌탈료</small><b>{formatRentalPrice(product, term)}</b></span>
                    <span className="tooltip-action">{isSelected ? "선택 해제" : "렌탈 플랜에 담기"} <ArrowUpRight size={13} /></span>
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <nav className="spatial-nav" aria-label="인접 공간으로 이동">
          {spatialActions.map((action) => (
            <button
              key={action.direction}
              className={`spatial-link spatial-link-${action.direction}`}
              onClick={() => onMoveSpatially(action.direction)}
              aria-label={`${action.label} 방향으로 이동`}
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
            <Sparkles size={15} /> 이 방의 가전 {roomProducts.length}개 <ChevronRight size={15} />
          </button>
        )}
      </motion.section>
    </AnimatePresence>
  );
}
