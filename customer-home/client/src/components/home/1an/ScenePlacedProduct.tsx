import React, { useState, useMemo } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import type { SceneSlot } from "@shared/sceneSlots";
import { getCategoryHeightScale } from "@shared/sceneSlots";
import type { ApplianceItem } from "@shared/floorplanPins";
import { pickProductImage } from "@/lib/randomProductImage";
import { getApplianceForCategory } from "@/lib/applianceCategoryMap";
import rawManifest from "@shared/productImageManifest.json";
import { FloorplanPinTooltip } from "./FloorplanPinTooltip";
import { useI18n } from "@/lib/i18n/useI18n";
import "./ScenePlacedProduct.css";

const BASE_URL = (rawManifest as { baseUrl?: string }).baseUrl || "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev";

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
  selectedColor,
  selectedModel,
  stageHeight = 714,
}: ScenePlacedProductProps) {
  const { t } = useI18n();
  const reducedMotion = useReducedMotion();
  const [showTooltip, setShowTooltip] = useState(false);

  const categorySlug = useMemo(() => {
    return getApplianceForCategory(product.category || product.id);
  }, [product.category, product.id]);

  const candidate = useMemo(() => {
    const picked = pickProductImage(categorySlug, {
      preferColor: selectedColor,
      modelCode: selectedModel,
    });
    if (picked && !picked.thumb?.includes("_bg") && !picked.full?.includes("_bg")) {
      return picked;
    }
    return null;
  }, [categorySlug, selectedColor, selectedModel]);

  const imgSrc = candidate?.thumb ? `${BASE_URL}/${candidate.thumb}` : product.icon || "/products/coway_purifier.png";
  const heightScale = getCategoryHeightScale(categorySlug);
  const targetHeightPx = Math.max(44, (stageHeight * (slot.heightPct / 100)) * heightScale);

  return (
    <div
      className={`scene-placed-product-wrapper ${isHighlighted ? "is-highlighted" : ""} ${reducedMotion ? "is-reduced-motion" : "animate-fade-in-up"}`}
      style={{
        left: `${slot.xPct}%`,
        top: `${slot.yPct}%`,
        zIndex: slot.zIndex,
        ["--skew-deg" as any]: `${slot.skewDeg}deg`,
      }}
      onClick={() => {
        setShowTooltip((prev) => !prev);
        onClick?.();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setShowTooltip((prev) => !prev);
          onClick?.();
        }
      }}
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
      role="button"
      tabIndex={0}
      aria-label={t("showroom.floorplan.placedProductAria", { name: product.name, defaultValue: product.name })}
    >
      <div
        className="scene-product-shadow"
        style={{ transform: `translate(-50%, 50%) scale(${slot.floorShadowScale})` }}
      />
      {typeof index === "number" && (
        <span
          className={`scene-placed-product-badge ${isBouncing ? "is-bouncing" : ""}`}
          aria-label={t("showroom.floorplan.placedBadgeAria", { index, defaultValue: String(index) })}
        >
          {index}
        </span>
      )}
      <img
        src={imgSrc}
        alt={product.name}
        className="scene-placed-product-img"
        style={{ height: `${targetHeightPx}px` }}
        loading="lazy"
      />
      {showTooltip && (
        <FloorplanPinTooltip
          label={candidate?.productName || product.name}
          className="scene-product-tooltip"
        />
      )}
    </div>
  );
}
export default ScenePlacedProduct;
