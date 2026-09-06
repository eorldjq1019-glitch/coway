export interface SceneCropBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export const ORIGINAL_SCENE_WIDTH = 1920;
export const ORIGINAL_SCENE_HEIGHT = 1071;

/**
 * 중앙 세대 외벽 바운딩 박스 (외벽 기준 측정치)
 */
export const SCENE_OUTER_WALL_BBOX: Record<string, SceneCropBox> = {
  studio: { left: 278, top: 12, width: 1378, height: 988 },
  tworoom: { left: 140, top: 24, width: 1640, height: 952 },
  "84a": { left: 60, top: 32, width: 1800, height: 960 },
};

/**
 * 외벽 바운딩 박스 바깥 4% 여백을 포함한 최종 크롭 박스 (0~1920, 0~1071 클램핑)
 */
export const SCENE_CROPS: Record<string, SceneCropBox> = {
  studio: { left: 223, top: 0, width: 1488, height: 1068 },
  tworoom: { left: 74, top: 0, width: 1772, height: 1028 },
  "84a": { left: 0, top: 0, width: 1920, height: 1036 },
  apt84: { left: 0, top: 0, width: 1920, height: 1036 },
};

export function getCropBox(housingTypeId: string): SceneCropBox {
  return SCENE_CROPS[housingTypeId] || SCENE_CROPS["84a"];
}

/**
 * 중앙 세대 외곽 다각형 마스크 좌표 (크롭본 기준 백분율 [xPct, yPct])
 */
export const SCENE_UNIT_POLYGON: Record<string, Array<[number, number]>> = {
  studio: [
    [52.0, 1.5],
    [96.0, 24.5],
    [96.0, 74.0],
    [53.5, 94.5],
    [4.5, 74.0],
    [4.5, 24.5],
  ],
  tworoom: [
    [50.0, 2.5],
    [96.5, 26.0],
    [96.5, 75.0],
    [52.0, 95.0],
    [4.0, 75.0],
    [4.0, 26.0],
  ],
  "84a": [
    [50.0, 3.0],
    [97.0, 27.0],
    [97.0, 76.0],
    [50.0, 96.0],
    [3.5, 76.0],
    [3.5, 27.0],
  ],
  apt84: [
    [50.0, 3.0],
    [97.0, 27.0],
    [97.0, 76.0],
    [50.0, 96.0],
    [3.5, 76.0],
    [3.5, 27.0],
  ],
};

export function getUnitPolygon(housingTypeId: string): Array<[number, number]> {
  return SCENE_UNIT_POLYGON[housingTypeId] || SCENE_UNIT_POLYGON["84a"];
}

export function getUnitPolygonClipPath(housingTypeId: string): string {
  const poly = getUnitPolygon(housingTypeId);
  const pts = poly.map(([x, y]) => `${x}% ${y}%`).join(", ");
  return `polygon(${pts})`;
}

export function isPointInPolygon(point: [number, number], polygon: Array<[number, number]>): boolean {
  const [x, y] = point;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i]!;
    const [xj, yj] = polygon[j]!;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}
