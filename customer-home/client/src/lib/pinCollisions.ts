export interface PinPosition {
  id: string;
  x: number;
  y: number;
  [key: string]: any;
}

/**
 * 도면 핀 좌우 겹침 감지 및 세로 24px 오프셋 밀어내기 순수 함수
 * @param pins 핀 위치 목록
 * @param collisionThresholdX x축 겹침 임계값 (기본값 8%)
 * @param offsetStepY 세로 오프셋 증분 (px, 기본값 24)
 */
export function resolvePinCollisions<T extends PinPosition>(
  pins: T[],
  collisionThresholdX: number = 8,
  offsetStepY: number = 24
): Array<T & { resolvedOffsetY: number }> {
  if (!pins || pins.length === 0) return [];

  const indexed = pins.map((p, index) => ({ ...p, _originalIndex: index }));
  const results: Array<T & { resolvedOffsetY: number; _originalIndex: number }> = [];

  for (let i = 0; i < indexed.length; i++) {
    const current = indexed[i];
    let offsetY = 0;

    for (const placed of results) {
      const diffX = Math.abs(current.x - placed.x);
      const diffY = Math.abs(current.y - placed.y);

      if (diffX < collisionThresholdX && diffY < 12) {
        offsetY = Math.max(offsetY, placed.resolvedOffsetY + offsetStepY);
      }
    }

    results.push({
      ...current,
      resolvedOffsetY: offsetY,
    });
  }

  return results.sort((a, b) => a._originalIndex - b._originalIndex);
}

export default resolvePinCollisions;
