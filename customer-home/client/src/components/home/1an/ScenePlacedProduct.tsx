import React, { useState } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import type { SceneSlot } from "@shared/sceneSlots";
import type { ApplianceItem } from "@shared/floorplanPins";
import { FloorplanPinTooltip } from "./FloorplanPinTooltip";
import { useI18n } from "@/lib/i18n/useI18n";
import "./ScenePlacedProduct.css";

export interface ScenePlacedProductProps {
  slot: SceneSlot;
  product: ApplianceItem;
  index?: number;
  isBouncing?: boolean;
  onClick?: () => void;
  isHighlighted?: boolean;
  selectedColor?: string;
  selectedModel?: string;
  stageHeight?: number;
}

export function ScenePlacedProduct({
  slot,
  product,
  index,
  isBouncing = false,
  onClick,
  isHighlighted = false,
}: ScenePlacedProductProps) {
  const { t } = useI18n();
  const reducedMotion = useReducedMotion();
  const [showTooltip, setShowTooltip] = useState(false);

  const handleClick = () => {
    setShowTooltip((prev) => !prev);
    onClick?.();
  };

  return (
    <div
      className={`scene-placed-product-wrapper ${isHighlighted ? "is-highlighted" : ""} ${
        reducedMotion ? "is-reduced-motion" : "animate-fade-in-up"
      }`}
      style={{
        left: `${slot.xPct}%`,
        top: `${slot.yPct}%`,
        zIndex: slot.zIndex,
      }}
      onClick={handleClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleClick();
        }
      }}
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
      role="button"
      tabIndex={0}
      aria-label={t("showroom.floorplan.placedProductAria", { name: product.name, defaultValue: product.name })}
    >
      {typeof index === "number" && (
        <span
          className={`scene-placed-product-badge ${isBouncing ? "is-bouncing" : ""}`}
          aria-label={t("showroom.floorplan.placedBadgeAria", { index, defaultValue: String(index) })}
        >
          {index}
        </span>
      )}
      {showTooltip && (
        <FloorplanPinTooltip
          label={product.name}
          className="scene-product-tooltip"
        />
      )}
    </div>
  );
}
export default ScenePlacedProduct;

