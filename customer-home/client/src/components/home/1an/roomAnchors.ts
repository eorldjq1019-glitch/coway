import { CATEGORY_TO_ROOM_SLUG } from "./realsceneTypes";
import { findProductBBox, UniformScaleResult } from "@shared/productImageBBox";

export interface RoomAnchor {
  bottomY: number;
  centerX: number;
  widthPct: number;
}

export const ROOM_ANCHORS: Record<string, { bottomY: number; centerX: number; widthPct: number }> = {
  "studio-bidet": { bottomY: 72, centerX: 77, widthPct: 22 }, "tworoom-bidet": { bottomY: 62, centerX: 52, widthPct: 36 }, "apt84-bidet": { bottomY: 67, centerX: 53, widthPct: 22 },
  "studio-induction": { bottomY: 79, centerX: 45, widthPct: 55 }, "tworoom-induction": { bottomY: 71, centerX: 60, widthPct: 45 }, "apt84-induction": { bottomY: 65, centerX: 50, widthPct: 42 },
  // 스탠드 전용 배경(2026-09-08 교체): 바닥이 화면 아래 35%까지 보인다.
  // 벽 앞 빈 바닥 중앙에 세우도록 아래·오른쪽으로 옮겼다.
  "studio-purifier": { bottomY: 82, centerX: 40, widthPct: 28 }, "studio-purifier-stand": { bottomY: 90, centerX: 58, widthPct: 26 },
  "tworoom-purifier": { bottomY: 80, centerX: 40, widthPct: 28 }, "tworoom-purifier-stand": { bottomY: 88, centerX: 35, widthPct: 24 },
  "apt84-purifier": { bottomY: 64, centerX: 55, widthPct: 18 }, "apt84-purifier-stand": { bottomY: 88, centerX: 62, widthPct: 24 },
  "studio-softener": { bottomY: 60, centerX: 45, widthPct: 10 }, "tworoom-softener": { bottomY: 69, centerX: 25, widthPct: 12 }, "apt84-softener": { bottomY: 73, centerX: 40, widthPct: 12 },
  "studio-air": { bottomY: 84, centerX: 30, widthPct: 24 }, "tworoom-air": { bottomY: 84, centerX: 32, widthPct: 22 }, "apt84-air": { bottomY: 83, centerX: 28, widthPct: 20 },
  "studio-aircon": { bottomY: 40, centerX: 50, widthPct: 40 }, "tworoom-aircon": { bottomY: 38, centerX: 50, widthPct: 38 }, "apt84-aircon": { bottomY: 36, centerX: 50, widthPct: 36 },
  "studio-bed-frame": { bottomY: 80, centerX: 50, widthPct: 62 }, "tworoom-bed-frame": { bottomY: 78, centerX: 50, widthPct: 60 }, "apt84-bed-frame": { bottomY: 78, centerX: 50, widthPct: 58 },
  "studio-dehumidifier": { bottomY: 84, centerX: 32, widthPct: 18 }, "tworoom-dehumidifier": { bottomY: 84, centerX: 30, widthPct: 18 }, "apt84-dehumidifier": { bottomY: 83, centerX: 28, widthPct: 16 },
  "studio-food-waste": { bottomY: 74, centerX: 50, widthPct: 16 }, "tworoom-food-waste": { bottomY: 72, centerX: 50, widthPct: 15 }, "apt84-food-waste": { bottomY: 70, centerX: 50, widthPct: 14 },
  "studio-humidifier": { bottomY: 76, centerX: 45, widthPct: 14 }, "tworoom-humidifier": { bottomY: 74, centerX: 45, widthPct: 14 }, "apt84-humidifier": { bottomY: 72, centerX: 45, widthPct: 13 },
  "studio-massage": { bottomY: 86, centerX: 45, widthPct: 40 }, "tworoom-massage": { bottomY: 86, centerX: 48, widthPct: 38 }, "apt84-massage": { bottomY: 85, centerX: 50, widthPct: 36 },
  "studio-massage-bed": { bottomY: 82, centerX: 50, widthPct: 58 }, "tworoom-massage-bed": { bottomY: 80, centerX: 50, widthPct: 56 }, "apt84-massage-bed": { bottomY: 80, centerX: 50, widthPct: 54 },
  "studio-mattress": { bottomY: 80, centerX: 50, widthPct: 60 }, "tworoom-mattress": { bottomY: 78, centerX: 50, widthPct: 58 }, "apt84-mattress": { bottomY: 78, centerX: 50, widthPct: 56 },
  "studio-onebody": { bottomY: 80, centerX: 50, widthPct: 60 }, "tworoom-onebody": { bottomY: 78, centerX: 50, widthPct: 58 }, "apt84-onebody": { bottomY: 78, centerX: 50, widthPct: 56 },
  "studio-style": { bottomY: 86, centerX: 70, widthPct: 22 }, "tworoom-style": { bottomY: 86, centerX: 72, widthPct: 20 }, "apt84-style": { bottomY: 85, centerX: 74, widthPct: 18 },
};

export type StandModelInput =
  | { subtype?: string | null; name?: string | null; displayName?: string | null; model?: string | null; id?: string | null }
  | string | null | undefined;

export function isStandType(model?: StandModelInput): boolean {
  if (!model) return false;
  if (typeof model === "string") return /스탠드|stand/i.test(model);
  if (model.subtype === "스탠드형" || (typeof model.subtype === "string" && /스탠드|stand/i.test(model.subtype))) return true;
  const name = model.name || model.displayName || "";
  if (/스탠드|stand/i.test(name) || (model.model && /스탠드|stand/i.test(model.model))) return true;
  if (model.id && (model.id === "p3" || /스탠드|stand/i.test(model.id))) return true;
  return false;
}


/** 주거형·카테고리로 앵커 키를 만든다. 관리자 편집기와 고객 화면이 같은 규칙을 써야 한다. */
export function buildAnchorKey(housing?: string, slug?: string, isStand?: boolean | StandModelInput): string {
  const h = housing === "studio" ? "studio" : housing === "tworoom" ? "tworoom" : "apt84";
  let s = CATEGORY_TO_ROOM_SLUG[slug ?? ""] || slug || "purifier";
  const stand = typeof isStand === "boolean" ? isStand : isStandType(isStand);
  if ((s === "purifier" || s === "purifier-stand") && stand) {
    s = "purifier-stand";
  }
  return `${h}-${s}`;
}

/**
 * 관리자에서 저장한 앵커가 있으면 그것을, 없으면 코드 상수를 쓴다.
 * 상수는 초기값이자 안전망이므로 지우지 않는다.
 */
export function resolveAnchorWithOverrides(
  overrides: Record<string, RoomAnchor> | undefined,
  housing?: string,
  slug?: string,
  isStand?: boolean | StandModelInput,
): RoomAnchor {
  const key = buildAnchorKey(housing, slug, isStand);
  const saved = overrides?.[key];
  if (saved) return { bottomY: saved.bottomY, centerX: saved.centerX, widthPct: saved.widthPct };
  return resolveAnchor(housing, slug, isStand);
}

export function resolveAnchor(
  housing?: string,
  slug?: string,
  isStand?: boolean | StandModelInput,
): RoomAnchor {
  const key = buildAnchorKey(housing, slug, isStand);
  const found = ROOM_ANCHORS[key];
  if (found) {
    return { bottomY: found.bottomY, centerX: found.centerX, widthPct: found.widthPct };
  }
  return { bottomY: 84, centerX: 50, widthPct: 24 };
}

export const UNIFORM_HEIGHT_PCT = 34;
export const LYING_CATEGORY_WIDTH_PCT = 58;
export const MAX_CONTENT_WIDTH_PCT = 50;
export const MAX_LYING_CONTENT_WIDTH_PCT = 62;

export const LYING_CATEGORY_SLUGS = new Set(["mattress", "bed-frame", "massage-bed", "onebody"]);

export interface UniformTarget {
  mode: "height" | "width";
  pct: number;
  maxContentWidthPct?: number;
}

export function resolveUniformTarget(slug: string): UniformTarget {
  const s = CATEGORY_TO_ROOM_SLUG[slug] || slug;
  if (LYING_CATEGORY_SLUGS.has(slug) || LYING_CATEGORY_SLUGS.has(s)) {
    return { mode: "width", pct: LYING_CATEGORY_WIDTH_PCT, maxContentWidthPct: MAX_LYING_CONTENT_WIDTH_PCT };
  }
  return { mode: "height", pct: UNIFORM_HEIGHT_PCT, maxContentWidthPct: MAX_CONTENT_WIDTH_PCT };
}

export function getAnchoredUniformScale(
  imageKeyOrBBox: string | Partial<import("@shared/productImageBBox").ProductImageBBox>,
  containWidth: number,
  targetOrWidthPct: number | UniformTarget = { mode: "height", pct: UNIFORM_HEIGHT_PCT, maxContentWidthPct: MAX_CONTENT_WIDTH_PCT },
  stageHeight: number = 812,
  bboxOverride?: Partial<import("@shared/productImageBBox").ProductImageBBox>,
): UniformScaleResult & { capped: boolean } {
  const bbox = (typeof imageKeyOrBBox === "object" && imageKeyOrBBox !== null)
    ? { ...findProductBBox(""), ...imageKeyOrBBox }
    : (bboxOverride ? { ...findProductBBox(imageKeyOrBBox), ...bboxOverride } : findProductBBox(imageKeyOrBBox));

  const safeW = bbox.w > 0 ? bbox.w : 1;
  const safeH = bbox.h > 0 ? bbox.h : 1;
  const iw = bbox.iw > 0 ? bbox.iw : 320;
  const ih = bbox.ih > 0 ? bbox.ih : 320;
  const aspect = iw / ih;

  const target: UniformTarget = typeof targetOrWidthPct === "number"
    ? { mode: "width", pct: targetOrWidthPct, maxContentWidthPct: MAX_CONTENT_WIDTH_PCT }
    : {
        ...targetOrWidthPct,
        maxContentWidthPct: targetOrWidthPct.maxContentWidthPct ?? (
          (targetOrWidthPct.mode === "width" && targetOrWidthPct.pct === LYING_CATEGORY_WIDTH_PCT)
            ? MAX_LYING_CONTENT_WIDTH_PCT
            : MAX_CONTENT_WIDTH_PCT
        )
      };

  let baseW: number;
  let baseH: number;
  let scale: number;
  let targetDimension: number;

  if (target.mode === "height") {
    targetDimension = Math.round(stageHeight * (target.pct / 100));
    baseH = targetDimension;
    scale = Number((1 / safeH).toFixed(4));
    baseW = Math.round(baseH * aspect);
  } else {
    targetDimension = Math.round(containWidth * (target.pct / 100));
    baseW = targetDimension;
    scale = Number((1 / safeW).toFixed(4));
    baseH = Math.round(baseW * aspect);
  }

  let W1 = Math.round(baseW * scale);
  let H1 = Math.round(baseH * scale);

  const maxPct = target.maxContentWidthPct ?? MAX_CONTENT_WIDTH_PCT;
  const maxContentW = containWidth * (maxPct / 100);
  const currentContentW = W1 * safeW;
  let capped = false;
  if (currentContentW > maxContentW) {
    capped = true;
    const capRatio = maxContentW / currentContentW;
    W1 = Math.floor(W1 * capRatio);
    H1 = Math.round(H1 * capRatio);
    baseW = Math.round(W1 / scale);
    baseH = Math.round(H1 / scale);
  }

  const cx = bbox.x + safeW / 2;
  const bottom = bbox.y + safeH;
  const tx = -(cx - 0.5) * baseW;
  const ty = (1 - bottom) * baseH;
  const transform = `translate(${Math.round(tx * scale)}px, ${Math.round(ty * scale)}px)`;

  return {
    scale,
    width: W1,
    height: H1,
    transform,
    bbox,
    targetDimension,
    targetType: target.mode,
    contentWidth: Math.round(W1 * safeW),
    contentHeight: Math.round(H1 * safeH),
    capped,
    style: {
      width: `${W1}px`,
      height: `${H1}px`,
      maxWidth: "none",
      maxHeight: "none",
      transform,
      transformOrigin: "center bottom",
    },
  };
}

