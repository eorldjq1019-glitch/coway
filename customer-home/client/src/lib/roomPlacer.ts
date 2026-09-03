export interface ProductDimensions {
  widthMm?: number;
  heightMm?: number;
  depthMm?: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface CalibrationData {
  p1: Point;
  p2: Point;
  realMm: number;
}

export interface PlacedProductItem {
  id: string;
  productId: string;
  name: string;
  imageUrl: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  referenceOnly: boolean;
}

/**
 * 치수 세 값이 모두 양수로 존재하는지 엄격 검증
 * 일부만 있는 경우(예: 높이만 있음)는 '없음'으로 취급
 */
export function isDimensionsValid(dims?: ProductDimensions | null): boolean {
  if (!dims) return false;
  const { widthMm, heightMm, depthMm } = dims;
  return Boolean(
    typeof widthMm === "number" &&
      widthMm > 0 &&
      typeof heightMm === "number" &&
      heightMm > 0 &&
      typeof depthMm === "number" &&
      depthMm > 0
  );
}

/**
 * 사진 속 기준 2점(예: 문 2,000mm, A4 297mm) 간의 픽셀 거리 대비 mm 축척 계산 (px/mm)
 */
export function calculatePixelScale(calib: CalibrationData): number {
  const dx = calib.p2.x - calib.p1.x;
  const dy = calib.p2.y - calib.p1.y;
  const pixelDist = Math.sqrt(dx * dx + dy * dy);
  if (calib.realMm <= 0 || pixelDist <= 0) return 1;
  return pixelDist / calib.realMm;
}

/**
 * 제품 치수 및 축척에 따른 캔버스 배치 크기 계산
 * 치수가 없거나 일부만 있는 경우: 25% 기본 크기 및 referenceOnly: true 반환
 */
export function calculateProductPixelSize(
  dims: ProductDimensions | undefined | null,
  canvasWidth: number,
  calib?: CalibrationData | null
): { width: number; height: number; referenceOnly: boolean } {
  if (!isDimensionsValid(dims) || !calib) {
    const width = Math.round(canvasWidth * 0.25);
    const height = Math.round(width * 1.3);
    return { width, height, referenceOnly: true };
  }

  const pxPerMm = calculatePixelScale(calib);
  const width = Math.max(20, Math.round((dims?.widthMm || 200) * pxPerMm));
  const height = Math.max(20, Math.round((dims?.heightMm || 300) * pxPerMm));
  return { width, height, referenceOnly: false };
}

/**
 * 배치 상태 히스토리 관리 (되돌리기 / Undo)
 */
export class RoomPlacerHistory {
  private history: PlacedProductItem[][] = [];

  constructor(initialItems: PlacedProductItem[] = []) {
    this.history.push(JSON.parse(JSON.stringify(initialItems)));
  }

  push(items: PlacedProductItem[]): void {
    this.history.push(JSON.parse(JSON.stringify(items)));
  }

  undo(): PlacedProductItem[] | null {
    if (this.history.length <= 1) return null;
    this.history.pop();
    return JSON.parse(JSON.stringify(this.history[this.history.length - 1]));
  }

  clear(): void {
    this.history = [];
  }
}
