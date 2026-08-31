import React, { useState, useRef } from "react";
import { ChevronLeft, ChevronRight, Plus, Check, Layers, Sparkles } from "lucide-react";
import { Product } from "../types";
import { APPLIANCE_LINEUP, ApplianceItem } from "./ShowroomBottomApplianceBar";
import { CATEGORY_MODELS, MobileProductModelSheet } from "./MobileProductModelSheet";
import { ROOM_REAL_SCENES, MODEL_SPECIFIC_SCENES } from "./realsceneTypes";
import { useGpuDetector } from "../../../hooks/useGpuDetector";
import "./ShowroomRealsceneView.css";

export { ROOM_REAL_SCENES, MODEL_SPECIFIC_SCENES };

interface ShowroomRealsceneViewProps {
  currentAppliance: ApplianceItem;
  onSelectAppliance: (item: ApplianceItem) => void;
  products: Product[];
  currentModelIndex: number;
  onModelIndexChange: (idx: number) => void;
  selectedIds: string[];
  onToggleProduct: (product: Product) => void;
}

export function ShowroomRealsceneView({
  currentAppliance,
  onSelectAppliance,
  products,
  currentModelIndex,
  onModelIndexChange,
  selectedIds,
  onToggleProduct,
}: ShowroomRealsceneViewProps) {
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [appliedToast, setAppliedToast] = useState<string | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const gpu = useGpuDetector();

  const models = CATEGORY_MODELS[currentAppliance.id] ?? CATEGORY_MODELS.purifier ?? [];
  const safeIdx = Math.max(0, Math.min(models.length - 1, currentModelIndex));
  const activeModel = models[safeIdx] ?? models[0];

  const defaultScene = ROOM_REAL_SCENES[currentAppliance.id] ?? ROOM_REAL_SCENES.purifier ?? {
    title: "쇼룸",
    image: "/assets/scene_center_purifier.jpg",
  };
  const activeSceneImg = (activeModel && MODEL_SPECIFIC_SCENES[activeModel.id]) || defaultScene.image;

  const currentIndexInLineup = APPLIANCE_LINEUP.findIndex((a) => a.id === currentAppliance.id);
  const totalCount = APPLIANCE_LINEUP.length;

  const triggerAppliedToast = (modelName: string) => {
    setAppliedToast(modelName);
    setTimeout(() => setAppliedToast(null), 2000);
  };

  const handlePrevScene = () => {
    const prevIdx = (currentIndexInLineup - 1 + totalCount) % totalCount;
    const prevItem = APPLIANCE_LINEUP[prevIdx];
    if (prevItem) {
      onSelectAppliance(prevItem);
      onModelIndexChange(0);
    }
  };

  const handleNextScene = () => {
    const nextIdx = (currentIndexInLineup + 1) % totalCount;
    const nextItem = APPLIANCE_LINEUP[nextIdx];
    if (nextItem) {
      onSelectAppliance(nextItem);
      onModelIndexChange(0);
    }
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
        if (nextM) triggerAppliedToast(nextM.name);
      }
    }
  };

  const categoryProducts = products.filter(
    (p) => p.category === currentAppliance.category || p.room === currentAppliance.room
  );
  const matchedProduct = categoryProducts[0] ?? products[0];
  const isSelected = matchedProduct ? selectedIds.includes(matchedProduct.id) : false;

  return (
    <div
      className={`realscene-mobile-stage ${gpu.isLowEndDevice ? "is-low-end" : ""}`}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="mobile-scene-bg-wrap">
        <img
          key={activeSceneImg}
          src={activeSceneImg}
          alt={activeModel?.name ?? defaultScene.title}
          className="mobile-scene-bg-img"
          loading={gpu.isLowEndDevice ? "lazy" : "eager"}
        />
        <div className="mobile-scene-light-gradient" />
      </div>

      {appliedToast ? (
        <div className="mobile-swipe-hint-pill toast-applied">
          <Sparkles size={11} />
          <span>✨ {appliedToast} 쇼룸 적용 완료!</span>
        </div>
      ) : (
        <div className="mobile-swipe-hint-pill">
          <Sparkles size={11} />
          <span>좌우: 가전 이동 ⸱ 위로: 라인업 뷰파인더</span>
        </div>
      )}

      <div className="mobile-slim-capsule-anchor">
        <div className="slim-floating-capsule-bar">
          <button
            type="button"
            className="capsule-info-toggle-btn"
            onClick={() => setIsSheetOpen(true)}
          >
            <span className="capsule-name">{activeModel?.name}</span>
            <span className="capsule-price">월 {activeModel?.monthlyFee.toLocaleString()}원~</span>
          </button>

          <div className="capsule-actions-row">
            <button
              type="button"
              className="capsule-models-btn"
              onClick={() => setIsSheetOpen(true)}
              aria-label="다른 모델 라인업"
            >
              <Layers size={13} />
              <span>라인업</span>
            </button>

            <button
              type="button"
              className={`capsule-cart-toggle-btn ${isSelected ? "is-active" : ""}`}
              onClick={() => matchedProduct && onToggleProduct(matchedProduct)}
              aria-label="플랜 담기"
            >
              {isSelected ? <><Check size={13} /> 담김</> : <><Plus size={13} /> 담기</>}
            </button>
          </div>
        </div>
      </div>

      <button type="button" className="mobile-nav-arrow arrow-left" onClick={handlePrevScene} aria-label="이전 가전">
        <ChevronLeft size={22} />
      </button>
      <button type="button" className="mobile-nav-arrow arrow-right" onClick={handleNextScene} aria-label="다음 가전">
        <ChevronRight size={22} />
      </button>

      <MobileProductModelSheet
        isOpen={isSheetOpen}
        onClose={() => setIsSheetOpen(false)}
        categoryKey={currentAppliance.id}
        categoryName={currentAppliance.name}
        selectedModelId={activeModel?.id ?? ""}
        onSelectModel={(m) => {
          const idx = models.findIndex((item) => item.id === m.id);
          if (idx !== -1) {
            onModelIndexChange(idx);
            triggerAppliedToast(m.name);
          }
        }}
        onAddToCart={() => matchedProduct && onToggleProduct(matchedProduct)}
        isAddedToCart={isSelected}
      />
    </div>
  );
}
