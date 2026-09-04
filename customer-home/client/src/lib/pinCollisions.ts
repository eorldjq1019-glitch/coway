export interface PinPosition {
  id: string;
  name?: string;
  x: number;
  y: number;
  [key: string]: any;
}

export interface CollisionBounds {
  minX?: number;
  maxX?: number;
  minY?: number;
  maxY?: number;
}

export interface PinCollisionOptions {
  stageWidth?: number;
  stageHeight?: number;
  pillHeightPx?: number;
  isPointMode?: boolean;
}

/**
 * Utility clamp function to keep a value strictly within bounds.
 */
export function clamp(val: number, min: number = 0, max: number = 100): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * 핀 pill의 실제 폭(px) 추정: 글자수 * 7px + 28px
 */
export function estimatePillWidth(name?: string): number {
  const len = name ? name.length : 4;
  return len * 7 + 28;
}

/**
 * 도면 핀 가로/세로 겹침 감지 및 충돌 해소 함수
 * stageWidth, stageHeight가 주어지면 px 공간에서 충돌 판정 및 교대 오프셋 해소
 */
export function resolvePinCollisions<T extends PinPosition>(
  pins: T[],
  collisionThresholdX: number = 8,
  offsetStepY: number = 24,
  bounds?: CollisionBounds,
  options?: PinCollisionOptions
): Array<T & { resolvedOffsetY: number; resolvedX: number; resolvedY: number }> {
  if (!pins || pins.length === 0) return [];

  const minX = bounds?.minX ?? 4;
  const maxX = bounds?.maxX ?? 96;
  const minY = bounds?.minY ?? 4;
  const maxY = bounds?.maxY ?? 96;

  const stageWidth = options?.stageWidth;
  const stageHeight = options?.stageHeight;
  const isPointMode = options?.isPointMode ?? false;
  const pillHeightPx = options?.pillHeightPx ?? (isPointMode ? 24 : 30);
  const getWidth = (name?: string) => (isPointMode ? pillHeightPx : estimatePillWidth(name));

  const indexed = pins.map((p, index) => ({
    ...p,
    _originalIndex: index,
  }));
  const results: Array<T & { resolvedOffsetY: number; resolvedX: number; resolvedY: number; _originalIndex: number }> = [];

  // 1. px 공간 판정 모드 (stageWidth & stageHeight 제공 시)
  if (typeof stageWidth === "number" && stageWidth > 0 && typeof stageHeight === "number" && stageHeight > 0) {
    const minCenterYPx = pillHeightPx / 2;
    const maxCenterYPx = stageHeight - pillHeightPx / 2;
    const step = offsetStepY || (isPointMode ? 24 : 28);

    for (let i = 0; i < indexed.length; i++) {
      const current = indexed[i];
      const clampedX = clamp(current.x, minX, maxX);
      const clampedY = clamp(current.y, minY, maxY);
      const currentXpx = (clampedX / 100) * stageWidth;
      const currentBaseYpx = (clampedY / 100) * stageHeight;
      const currentWidth = getWidth(current.name);

      let chosenOffsetY = 0;
      let minOverlapScore = Infinity;
      let bestFallbackOffset = 0;

      for (let k = 0; k <= 10; k++) {
        const multipliers = k === 0 ? [0] : [k, -k];

        for (const mult of multipliers) {
          const candidateOffset = mult * step;
          const candidateCenterY = currentBaseYpx + candidateOffset;

          if (candidateCenterY < minCenterYPx || candidateCenterY > maxCenterYPx) {
            continue;
          }

          let hasCollision = false;
          let overlapScore = 0;

          for (const placed of results) {
            const placedXpx = (placed.resolvedX / 100) * stageWidth;
            const placedCenterY = (placed.resolvedY / 100) * stageHeight + placed.resolvedOffsetY;
            const placedWidth = getWidth(placed.name);

            const reqDistX = (currentWidth + placedWidth) / 2;
            const distXPx = Math.abs(currentXpx - placedXpx);
            const posYDiffPx = Math.abs(candidateCenterY - placedCenterY);

            if (distXPx < reqDistX && posYDiffPx < pillHeightPx) {
              hasCollision = true;
              overlapScore += (reqDistX - distXPx) * (pillHeightPx - posYDiffPx);
            }
          }

          if (!hasCollision) {
            chosenOffsetY = candidateOffset;
            minOverlapScore = 0;
            break;
          }

          if (overlapScore < minOverlapScore) {
            minOverlapScore = overlapScore;
            bestFallbackOffset = candidateOffset;
          }
        }

        if (minOverlapScore === 0) break;
      }

      if (minOverlapScore !== 0) {
        chosenOffsetY = bestFallbackOffset;
      }

      results.push({
        ...current,
        resolvedOffsetY: chosenOffsetY,
        resolvedX: clampedX,
        resolvedY: clampedY,
      });
    }

    return results.sort((a, b) => a._originalIndex - b._originalIndex);
  }

  // 2. 기존 백분율(%) 기반 호환 모드 (stageWidth 없을 때)
  for (let i = 0; i < indexed.length; i++) {
    const current = indexed[i];
    let offsetY = 0;
    const clampedX = clamp(current.x, minX, maxX);
    const clampedY = clamp(current.y, minY, maxY);

    for (const placed of results) {
      const diffX = Math.abs(clampedX - placed.resolvedX);
      const diffY = Math.abs(clampedY - placed.resolvedY);

      if (diffX < collisionThresholdX && diffY < 12) {
        offsetY = Math.max(offsetY, placed.resolvedOffsetY + offsetStepY);
      }
    }

    results.push({
      ...current,
      resolvedOffsetY: offsetY,
      resolvedX: clampedX,
      resolvedY: clampedY,
    });
  }

  return results.sort((a, b) => a._originalIndex - b._originalIndex);
}

export default resolvePinCollisions;
