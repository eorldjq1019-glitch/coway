/**
 * 도면 원본(1920x1071) 및 패딩(2496x1392) 간의 좌표계 변환 모듈 (M39)
 */

export const FLOORPLAN_DIMENSIONS = {
  PADDED_WIDTH: 2496,
  PADDED_HEIGHT: 1392,
  ORIGINAL_WIDTH: 1920,
  ORIGINAL_HEIGHT: 1071,
  OFFSET_X: 288,
  OFFSET_Y: 160,
} as const;

export const FLOORPLAN_SCALE = {
  offXPercent: (FLOORPLAN_DIMENSIONS.OFFSET_X / FLOORPLAN_DIMENSIONS.PADDED_WIDTH) * 100, // 11.538%
  offYPercent: (FLOORPLAN_DIMENSIONS.OFFSET_Y / FLOORPLAN_DIMENSIONS.PADDED_HEIGHT) * 100, // 11.494%
  scaleX: FLOORPLAN_DIMENSIONS.ORIGINAL_WIDTH / FLOORPLAN_DIMENSIONS.PADDED_WIDTH, // 0.7692
  scaleY: FLOORPLAN_DIMENSIONS.ORIGINAL_HEIGHT / FLOORPLAN_DIMENSIONS.PADDED_HEIGHT, // 0.7693
} as const;

/**
 * Padded 도면 백분율 좌표(0~100)를 원본 도면 백분율 좌표(0~100)로 변환
 */
export function paddedToOriginalPercent(xPadded: number, yPadded: number): { x: number; y: number } {
  const pixelX = (xPadded / 100) * FLOORPLAN_DIMENSIONS.PADDED_WIDTH;
  const pixelY = (yPadded / 100) * FLOORPLAN_DIMENSIONS.PADDED_HEIGHT;

  const origPixelX = pixelX - FLOORPLAN_DIMENSIONS.OFFSET_X;
  const origPixelY = pixelY - FLOORPLAN_DIMENSIONS.OFFSET_Y;

  const x = Math.round(((origPixelX / FLOORPLAN_DIMENSIONS.ORIGINAL_WIDTH) * 100) * 100) / 100;
  const y = Math.round(((origPixelY / FLOORPLAN_DIMENSIONS.ORIGINAL_HEIGHT) * 100) * 100) / 100;

  return { x, y };
}

/**
 * 원본 도면 백분율 좌표(0~100)를 Padded 도면 백분율 좌표(0~100)로 역변환
 */
export function originalToPaddedPercent(xOrig: number, yOrig: number): { x: number; y: number } {
  const pixelX = (xOrig / 100) * FLOORPLAN_DIMENSIONS.ORIGINAL_WIDTH + FLOORPLAN_DIMENSIONS.OFFSET_X;
  const pixelY = (yOrig / 100) * FLOORPLAN_DIMENSIONS.ORIGINAL_HEIGHT + FLOORPLAN_DIMENSIONS.OFFSET_Y;

  const x = Math.round(((pixelX / FLOORPLAN_DIMENSIONS.PADDED_WIDTH) * 100) * 100) / 100;
  const y = Math.round(((pixelY / FLOORPLAN_DIMENSIONS.PADDED_HEIGHT) * 100) * 100) / 100;

  return { x, y };
}
