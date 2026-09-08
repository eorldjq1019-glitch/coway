/**
 * 확대·이동 계산. 화면 없이 검증할 수 있도록 훅에서 떼어 둔다.
 */

/**
 * 최대 확대 배율.
 * 제품 원본이 700px이고 그중 제품이 차지하는 영역은 절반 남짓이라,
 * 3배까지 키우면 원본 픽셀보다 훨씬 크게 늘려 그리게 되어 뭉갠다.
 * 2.2배는 화면 배율 3인 휴대폰에서도 원본 해상도에 가깝게 유지된다.
 */
export const MAX_ZOOM_SCALE = 2.2;

export function clampScale(scale: number): number {
  return Math.min(MAX_ZOOM_SCALE, Math.max(1, Math.round(scale * 100) / 100));
}

export function computePinchScale(initialScale: number, initialDist: number, currentDist: number): number {
  return initialDist <= 0 ? initialScale : clampScale(initialScale * (currentDist / initialDist));
}

export function clampPan(
  pan: { x: number; y: number },
  scale: number,
  bounds: { width: number; height: number },
): { x: number; y: number } {
  if (scale <= 1) return { x: 0, y: 0 };
  const maxX = Math.max(0, (bounds.width * (scale - 1)) / 2);
  const maxY = Math.max(0, (bounds.height * (scale - 1)) / 2);
  return { x: Math.max(-maxX, Math.min(maxX, pan.x)), y: Math.max(-maxY, Math.min(maxY, pan.y)) };
}

/** 확대 상태에서는 스와이프가 화면 이동과 겹치므로 막는다. */
export function isSwipeAllowed(scale: number): boolean {
  return scale <= 1;
}
