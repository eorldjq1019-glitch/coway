import rawBBoxData from "./productImageBBox.json" with { type: "json" };

export interface ProductImageBBox {
  x: number; y: number; w: number; h: number; iw: number; ih: number;
}

export interface UniformScaleResult {
  scale: number; width: number; height: number; transform: string; bbox: ProductImageBBox;
  targetDimension: number; targetType: "height" | "width"; contentWidth: number; contentHeight: number;
  style: { width: string; height: string; maxWidth: string; maxHeight: string; transform: string; transformOrigin: string; };
}

export const DEFAULT_BBOX: ProductImageBBox = { x: 0, y: 0, w: 1, h: 1, iw: 320, ih: 320 };

const bboxMap = rawBBoxData as unknown as Record<string, ProductImageBBox>;
const normalizedMap = new Map<string, ProductImageBBox>();

for (const [key, bbox] of Object.entries(bboxMap)) {
  normalizedMap.set(key.toLowerCase(), bbox);
  const baseName = key.split("/").pop()?.toLowerCase();
  if (baseName) {
    normalizedMap.set(baseName, bbox);
    normalizedMap.set(baseName.replace(/\.(full|thumb)\.webp$/, ""), bbox);
  }
}

export function findProductBBox(imageKey: string): ProductImageBBox {
  if (!imageKey) return DEFAULT_BBOX;
  const direct = bboxMap[imageKey];
  if (direct) return direct;
  const clean = imageKey.replace(/^https?:\/\/[^/]+\//, "").replace(/^\//, "").replace(/\.thumb\.webp$/, ".full.webp").toLowerCase();
  const found = normalizedMap.get(clean);
  if (found) return found;

  const baseName = clean.split("/").pop();
  if (baseName) {
    const fromBase = normalizedMap.get(baseName) || normalizedMap.get(baseName.replace(/\.(full|thumb)\.webp$/, ""));
    if (fromBase) return fromBase;
  }
  for (const [k, v] of Object.entries(bboxMap)) {
    if (clean.includes(k.toLowerCase()) || k.toLowerCase().includes(clean)) return v;
  }
  return DEFAULT_BBOX;
}

export function isWideShape(shapeOrCat: string): boolean {
  return ["induction", "mattress", "bed-frame", "massage-bed", "onebody", "인덕션", "전기레인지", "매트리스", "침대프레임", "안마베드", "wide"].includes(shapeOrCat.toLowerCase().trim());
}

export function isBidetOrMassage(shapeOrCat: string): boolean {
  return ["bidet", "massage", "비데", "안마의자"].includes(shapeOrCat.toLowerCase().trim());
}

export function isAircon(shapeOrCat: string): boolean {
  return ["aircon", "에어컨"].includes(shapeOrCat.toLowerCase().trim());
}

export function getUniformScale(
  imageKey: string, targetBoxPx: { width: number; height: number } | number, shape: string = "tall"
): UniformScaleResult {
  const bbox = findProductBBox(imageKey);
  const safeW = bbox.w > 0 ? bbox.w : 1, safeH = bbox.h > 0 ? bbox.h : 1;
  const iw = bbox.iw > 0 ? bbox.iw : 320, ih = bbox.ih > 0 ? bbox.ih : 320, aspect = iw / ih;

  if (typeof targetBoxPx === "number") {
    const targetContentH = Math.round(targetBoxPx * 0.72), scale = Number((1 / safeH).toFixed(4));
    const baseH = targetContentH, baseW = Math.round(baseH * aspect);
    const cx = bbox.x + safeW / 2, cy = bbox.y + safeH / 2;
    const tx = Math.round(-(cx - 0.5) * baseW), ty = Math.round(-(cy - 0.5) * baseH);
    const transform = `scale(${scale}) translate(${tx}px, ${ty}px)`;
    return {
      scale, width: Math.round(baseW * scale), height: Math.round(baseH * scale), transform, bbox,
      targetDimension: targetContentH, targetType: "height", contentWidth: Math.round(baseW * scale * safeW),
      contentHeight: targetContentH,
      style: { width: `${baseW}px`, height: `${baseH}px`, maxWidth: "none", maxHeight: "none", transform, transformOrigin: "center center" },
    };
  }

  const stageW = targetBoxPx.width || 375, stageH = targetBoxPx.height || 812;
  let targetType: "height" | "width" = "height", targetDimension: number;

  if (isWideShape(shape)) {
    targetType = "width"; targetDimension = Math.round(stageW * 0.62);
  } else if (isAircon(shape)) {
    targetType = "width"; targetDimension = Math.round(stageW * 0.45);
  } else if (isBidetOrMassage(shape)) {
    targetType = "height"; targetDimension = Math.round(stageH * 0.40);
  } else {
    targetType = "height"; targetDimension = Math.round(stageH * 0.48);
  }

  let baseW: number, baseH: number, scale: number;
  if (targetType === "width") {
    baseW = targetDimension; scale = Number((1 / safeW).toFixed(4)); baseH = Math.round(baseW / aspect);
  } else {
    baseH = targetDimension; scale = Number((1 / safeH).toFixed(4)); baseW = Math.round(baseH * aspect);
  }

  const cx = bbox.x + safeW / 2, bottom = bbox.y + safeH;
  const tx = Math.round(-(cx - 0.5) * baseW), ty = Math.round((1 - bottom) * baseH);
  const transform = `scale(${scale}) translate(${tx}px, ${ty}px)`;

  return {
    scale, width: Math.round(baseW * scale), height: Math.round(baseH * scale), transform, bbox,
    targetDimension, targetType, contentWidth: Math.round(baseW * scale * safeW), contentHeight: Math.round(baseH * scale * safeH),
    style: { width: `${baseW}px`, height: `${baseH}px`, maxWidth: "none", maxHeight: "none", transform, transformOrigin: "center bottom" },
  };
}
