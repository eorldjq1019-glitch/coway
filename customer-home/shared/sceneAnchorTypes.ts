import { z } from "zod";

/**
 * 실사 뷰 앵커 — 주거형 × 카테고리마다 제품을 어디에 얼마나 크게 놓을지 정한다.
 *
 * 위치는 여기 한 벌로만 관리한다(제품마다 좌표를 두지 않는다).
 * 제품별 편차는 크기 배율(`sizeScale`) 하나로 조정한다.
 */
export const HOUSING_IDS = ["studio", "tworoom", "apt84"] as const;
export type HousingId = (typeof HOUSING_IDS)[number];

export const sceneAnchorSchema = z.object({
  /** 제품 바닥이 놓이는 높이. 스테이지 상단 기준 % */
  bottomY: z.number().min(20).max(98),
  /** 제품 좌우 중심. 스테이지 좌측 기준 % */
  centerX: z.number().min(2).max(98),
  /** 제품 콘텐츠 폭. 스테이지 폭 기준 % */
  widthPct: z.number().min(5).max(80),
});

export type SceneAnchor = z.infer<typeof sceneAnchorSchema>;

/** 문서 ID 형식: `<housing>-<slug>` (예: studio-bidet) */
export const sceneAnchorKeySchema = z
  .string()
  .regex(/^(studio|tworoom|apt84)-[a-z][a-z0-9-]{1,40}$/, "앵커 키는 <주거형>-<카테고리> 형식이어야 합니다.");

export const sceneAnchorSaveSchema = z.object({
  key: sceneAnchorKeySchema,
  anchor: sceneAnchorSchema,
});

/** 제품별 크기 배율. 1.0이 기준이고 누끼 여백 차이를 보정한다. */
export const SIZE_SCALE_MIN = 0.5;
export const SIZE_SCALE_MAX = 2.0;
export const SIZE_SCALE_DEFAULT = 1.0;

export const sizeScaleSchema = z.number().min(SIZE_SCALE_MIN).max(SIZE_SCALE_MAX);

/** 범위를 벗어난 배율을 안전한 값으로 좁힌다. 저장된 데이터가 낡아도 화면이 깨지지 않게. */
export function clampSizeScale(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return SIZE_SCALE_DEFAULT;
  return Math.min(SIZE_SCALE_MAX, Math.max(SIZE_SCALE_MIN, value));
}

/** 드래그 좌표를 0.5% 단위로 맞춘다. 손으로 미세하게 흔들려도 값이 튀지 않게. */
export function snapPercent(value: number): number {
  return Math.round(value * 2) / 2;
}

/**
 * 관리자 화면에서 끌어 놓은 지점을 앵커 값으로 바꾼다.
 * 스키마 범위를 넘는 위치로는 저장할 수 없으므로 여기서 미리 좁힌다.
 */
export function pointerToAnchor(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
): { centerX: number; bottomY: number } {
  if (rect.width <= 0 || rect.height <= 0) return { centerX: 50, bottomY: 80 };
  const rawX = ((clientX - rect.left) / rect.width) * 100;
  const rawY = ((clientY - rect.top) / rect.height) * 100;
  return {
    centerX: snapPercent(Math.min(98, Math.max(2, rawX))),
    bottomY: snapPercent(Math.min(98, Math.max(20, rawY))),
  };
}
