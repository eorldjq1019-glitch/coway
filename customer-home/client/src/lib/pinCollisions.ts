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
 * 도면 핀 가로/세로 겹침 감지, 양방향 오프셋 조정 및 클램프 순수 함수
 */
export function resolvePinCollisions<T extends PinPosition>(
  pins: T[],
  collisionThresholdX: number = 8,
  offsetStepY: number = 24,
  bounds?: CollisionBounds
): Array<T & { resolvedOffsetY: number; resolvedX: number; resolvedY: number }> {
  if (!pins || pins.length === 0) return [];

  const minX = bounds?.minX ?? 4;
  const maxX = bounds?.maxX ?? 96;
  const minY = bounds?.minY ?? 4;
  const maxY = bounds?.maxY ?? 96;

  const indexed = pins.map((p, index) => ({
    ...p,
    _originalIndex: index,
  }));
  const results: Array<T & { resolvedOffsetY: number; resolvedX: number; resolvedY: number; _originalIndex: number }> = [];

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
