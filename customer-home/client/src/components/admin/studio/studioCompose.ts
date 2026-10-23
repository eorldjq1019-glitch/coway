/**
 * AI 공간 합성 스튜디오 캔버스 렌더링 및 좌표/크기/필터 변환 순수 함수
 * 200줄 단일 책임 원칙 준수
 */

import { UPLOAD_MAX_BYTES, UPLOAD_MAX_LABEL } from "@shared/uploadLimits";

export interface StudioTransformParams {
  canvasWidth: number;
  canvasHeight: number;
  productNaturalWidth: number;
  productNaturalHeight: number;
  posX: number;          // 10 ~ 90 (%)
  posY: number;          // 10 ~ 90 (%)
  scale: number;         // 0.3 ~ 1.5
  shadowBlur?: number;   // px (default 15)
  shadowOpacity: number; // 0 ~ 1
  brightness: number;    // 70 ~ 130 (%)
}

export interface ProductPlacement {
  centerX: number;
  centerY: number;
  x: number;
  y: number;
  width: number;
  height: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  shadowBlur: number;
  shadowColor: string;
  brightnessPercent: number;
  filter: string;
}

export const BACKGROUND_PRESETS = [
  { id: "studio_kitchen", label: "원룸 모던 주방 (35m²)", src: "/assets/scene_center_purifier.jpg" },
  { id: "tworoom_living", label: "투룸 내추럴 거실 (59m²)", src: "/assets/scene_center_air.jpg" },
  { id: "apt84_kitchen", label: "다가구 대리석 주방 (84m²)", src: "/assets/scene_center_purifier_stand.jpg" },
  { id: "bedroom_relax", label: "호텔식 침실/안방", src: "/assets/scene_center_mattress.jpg" },
  { id: "spa_bath", label: "프리미엄 욕실", src: "/assets/scene_center_bidet.jpg" },
];

/**
 * DOM 미리보기(.canvas-frame & .product-layer)와 100% 동일한 수식으로 캔버스 좌표 및 크기 계산
 */
export function calculateProductPlacement(params: StudioTransformParams): ProductPlacement {
  const {
    canvasWidth, canvasHeight, productNaturalWidth, productNaturalHeight,
    posX, posY, scale, shadowBlur = 15, shadowOpacity, brightness,
  } = params;

  // 1. 중심 좌표 (% -> px)
  const centerX = (posX / 100) * canvasWidth;
  const centerY = (posY / 100) * canvasHeight;

  // 2. 가전 레이어 기본 크기 비율 (프리뷰 520x325 프레임 내 220x220 max-box 매핑)
  const maxBoxW = canvasWidth * (220 / 520);
  const maxBoxH = canvasHeight * (220 / 325);
  const aspect = (productNaturalWidth || 1) / (productNaturalHeight || 1);
  const boxAspect = maxBoxW / maxBoxH;

  let fitW: number;
  let fitH: number;
  if (aspect >= boxAspect) {
    fitW = maxBoxW;
    fitH = maxBoxW / aspect;
  } else {
    fitH = maxBoxH;
    fitW = maxBoxH * aspect;
  }

  // 3. scale 적용 및 translate(-50%, -50%) 좌표 변환
  const width = fitW * scale;
  const height = fitH * scale;
  const x = centerX - width / 2;
  const y = centerY - height / 2;

  // 4. 그림자 및 조명 필터 변환
  const shadowScale = canvasHeight / 325;
  const shadowOffsetY = Math.round(shadowBlur * shadowScale);
  const shadowBlurRadius = Math.round(shadowBlur * shadowScale);
  const shadowColor = `rgba(0, 0, 0, ${shadowOpacity})`;
  const filter = `drop-shadow(0px ${shadowOffsetY}px ${shadowBlurRadius}px ${shadowColor}) brightness(${brightness}%)`;

  return {
    centerX, centerY, x, y, width, height,
    shadowOffsetX: 0, shadowOffsetY, shadowBlur: shadowBlurRadius,
    shadowColor, brightnessPercent: brightness, filter,
  };
}

/**
 * 캔버스에 배경 및 가전 합성 렌더링
 */
export function renderStudioComposition(
  canvas: HTMLCanvasElement,
  bgImg: CanvasImageSource,
  productImg: CanvasImageSource,
  params: StudioTransformParams
): void {
  canvas.width = params.canvasWidth;
  canvas.height = params.canvasHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bgImg, 0, 0, canvas.width, canvas.height);

  const placement = calculateProductPlacement(params);
  ctx.save();
  if (typeof ctx.filter !== "undefined") {
    ctx.filter = placement.filter;
  }
  ctx.drawImage(productImg, placement.x, placement.y, placement.width, placement.height);
  ctx.restore();
}

/**
 * crossOrigin = "anonymous" 적용된 이미지 로더 (캔버스 오염 방지)
 */
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export async function prepareImageUpload(imgSrc: string) {
  const resp = await fetch(imgSrc);
  if (!resp.ok) throw new Error("Failed to load source image");
  const blob = await resp.blob();
  if (!["image/jpeg", "image/png", "image/webp"].includes(blob.type)) {
    throw new Error("Only JPG, PNG, WEBP formats are supported.");
  }
  if (blob.size > UPLOAD_MAX_BYTES) throw new Error(`Image size must be ${UPLOAD_MAX_LABEL} or less.`);
  const base64 = await blobToBase64(blob);
  const ext = blob.type === "image/png" ? ".png" : blob.type === "image/webp" ? ".webp" : ".jpg";
  return { blob, base64, ext };
}
