import { CATEGORY_TO_ROOM_SLUG } from "./realsceneTypes";
import { findProductBBox, UniformScaleResult } from "@shared/productImageBBox";

export interface RoomAnchor {
  bottomY: number;
  centerX: number;
  widthPct: number | null;
}

export const ROOM_ANCHORS: Record<string, { bottomY: number; centerX: number; widthPct: number }> = {
  "studio-bidet": { bottomY: 72, centerX: 77, widthPct: 22 },
  "tworoom-bidet": { bottomY: 62, centerX: 52, widthPct: 36 },
  "apt84-bidet": { bottomY: 67, centerX: 53, widthPct: 22 },
  "studio-induction": { bottomY: 79, centerX: 45, widthPct: 55 },
  "tworoom-induction": { bottomY: 71, centerX: 60, widthPct: 45 },
  "apt84-induction": { bottomY: 61, centerX: 50, widthPct: 45 },
  "studio-purifier": { bottomY: 82, centerX: 40, widthPct: 28 },
  "tworoom-purifier": { bottomY: 80, centerX: 40, widthPct: 28 },
  "apt84-purifier": { bottomY: 64, centerX: 55, widthPct: 18 },
  "tworoom-purifier-stand": { bottomY: 88, centerX: 35, widthPct: 24 },
  "studio-softener": { bottomY: 60, centerX: 45, widthPct: 10 },
  "tworoom-softener": { bottomY: 69, centerX: 25, widthPct: 12 },
  "apt84-softener": { bottomY: 73, centerX: 40, widthPct: 12 },
};

export function resolveAnchor(
  housing?: string,
  slug?: string,
  isStandType?: boolean,
): RoomAnchor {
  const h = housing === "studio" ? "studio" : housing === "tworoom" ? "tworoom" : "apt84";
  let s = CATEGORY_TO_ROOM_SLUG[slug ?? ""] || slug || "purifier";
  if (h === "tworoom" && (s === "purifier" || s === "purifier-stand") && isStandType) {
    s = "purifier-stand";
  }
  const key = `${h}-${s}`;
  const found = ROOM_ANCHORS[key];
  if (found) {
    return { bottomY: found.bottomY, centerX: found.centerX, widthPct: found.widthPct };
  }
  return { bottomY: 78, centerX: 50, widthPct: null };
}

export function getAnchoredUniformScale(
  imageKey: string,
  containWidth: number,
  widthPct: number,
): UniformScaleResult {
  const bbox = findProductBBox(imageKey);
  const safeW = bbox.w > 0 ? bbox.w : 1;
  const safeH = bbox.h > 0 ? bbox.h : 1;
  const iw = bbox.iw > 0 ? bbox.iw : 320;
  const ih = bbox.ih > 0 ? bbox.ih : 320;
  const aspect = iw / ih;

  const targetDimension = Math.round(containWidth * (widthPct / 100));
  const baseW = targetDimension;
  const scale = Number((1 / safeW).toFixed(4));
  const baseH = Math.round(baseW / aspect);

  const cx = bbox.x + safeW / 2;
  const bottom = bbox.y + safeH;
  const tx = Math.round(-(cx - 0.5) * baseW);
  const ty = Math.round((1 - bottom) * baseH);
  const transform = `scale(${scale}) translate(${tx}px, ${ty}px)`;

  return {
    scale,
    width: Math.round(baseW * scale),
    height: Math.round(baseH * scale),
    transform,
    bbox,
    targetDimension,
    targetType: "width",
    contentWidth: targetDimension,
    contentHeight: Math.round(baseH * scale * safeH),
    style: {
      width: `${baseW}px`,
      height: `${baseH}px`,
      maxWidth: "none",
      maxHeight: "none",
      transform,
      transformOrigin: "center bottom",
    },
  };
}
