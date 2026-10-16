/**
 * 원통형 3D 리본 캐러셀 각도 및 반지름 수학 유틸리티
 */

export interface RibbonLayout {
  radius: number;
  angleStep: number;
}

export function ribbonLayout(n: number, cardWidth: number): RibbonLayout {
  if (n <= 1 || cardWidth <= 0) return { radius: 0, angleStep: 0 };
  const angleStep = 360 / n;
  const radius = Math.round((cardWidth / 2) / Math.tan(Math.PI / n));
  return { radius, angleStep };
}

export function normalizeAngle(angle: number): number {
  const mod = angle % 360;
  return mod < 0 ? mod + 360 : mod;
}

export function snapToCard(currentAngle: number, n: number): number {
  if (n <= 0) return currentAngle;
  const angleStep = 360 / n;
  return Math.round(currentAngle / angleStep) * angleStep;
}

export interface DragState {
  x: number;
  y: number;
  angle: number;
  active: boolean;
  captured: boolean;
}

export function calcPointerMove(
  e: { clientX: number; clientY: number },
  start: DragState,
  cardWidth: number,
  angleStep: number
): { angle: number; shouldCapture: boolean; abort: boolean } {
  if (!start.active) return { angle: start.angle, shouldCapture: false, abort: false };
  const dx = e.clientX - start.x;
  const dy = e.clientY - start.y;
  if (!start.captured) {
    if (Math.hypot(dx, dy) >= 8) {
      if (Math.abs(dx) > Math.abs(dy)) return { angle: start.angle + (dx / cardWidth) * angleStep, shouldCapture: true, abort: false };
      return { angle: start.angle, shouldCapture: false, abort: true };
    }
    return { angle: start.angle, shouldCapture: false, abort: false };
  }
  return { angle: start.angle + (dx / cardWidth) * angleStep, shouldCapture: false, abort: false };
}
