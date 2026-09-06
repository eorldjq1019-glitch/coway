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
