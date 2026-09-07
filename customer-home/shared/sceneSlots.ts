import { getCropBox, type SceneCropBox, ORIGINAL_SCENE_WIDTH, ORIGINAL_SCENE_HEIGHT } from "./sceneCrops.js";

export interface SceneSlot {
  id: string;
  xPct: number;
  yPct: number;
  heightPct: number;
  skewDeg: number;
  zIndex: number;
  floorShadowScale: number;
  allow: string[];
}

export const CATEGORY_HEIGHT_SCALE: Record<string, number> = {
  purifier: 1.0,
  air: 0.85,
  bidet: 0.45,
  softener: 0.9,
  induction: 0.15,
  massage: 1.1,
  mattress: 0.24,
  onebody: 1.0,
  style: 1.1,
  "food-waste": 0.5,
  humidifier: 0.6,
  dehumidifier: 0.7,
  aircon: 0.8,
  "bed-frame": 0.3,
  "massage-bed": 0.4,
};

export const SCENE_SLOTS: Record<string, SceneSlot[]> = {
  studio: [
    {
      id: "slot_desk",
      xPct: 54,
      yPct: 37,
      heightPct: 28,
      skewDeg: -6,
      zIndex: 10,
      floorShadowScale: 1.0,
      allow: ["purifier", "softener"],
    },
    {
      id: "slot_sofa",
      xPct: 34,
      yPct: 79,
      heightPct: 30,
      skewDeg: -6,
      zIndex: 12,
      floorShadowScale: 1.1,
      allow: ["air", "dehumidifier", "humidifier"],
    },
    {
      id: "slot_bed",
      xPct: 27,
      yPct: 30,
      heightPct: 19,
      skewDeg: 0,
      zIndex: 8,
      floorShadowScale: 0.9,
      allow: ["mattress", "massage-bed"],
    },
    {
      id: "slot_kitchen",
      xPct: 70,
      yPct: 25,
      heightPct: 12,
      skewDeg: -6,
      zIndex: 9,
      floorShadowScale: 0.8,
      allow: ["induction", "onebody", "food-waste", "purifier"],
    },
  ],
  tworoom: [
    {
      id: "slot_living_sofa",
      xPct: 35,
      yPct: 50,
      heightPct: 27,
      skewDeg: -6,
      zIndex: 11,
      floorShadowScale: 1.0,
      allow: ["air", "dehumidifier", "humidifier", "massage"],
    },
    {
      id: "slot_kitchen_island",
      xPct: 68,
      yPct: 35,
      heightPct: 20,
      skewDeg: -6,
      zIndex: 10,
      floorShadowScale: 0.9,
      allow: ["purifier", "induction", "food-waste", "onebody"],
    },
    {
      id: "slot_bedroom",
      xPct: 25,
      yPct: 25,
      heightPct: 22,
      skewDeg: 0,
      zIndex: 8,
      floorShadowScale: 0.9,
      allow: ["air", "softener", "mattress", "style"],
    },
    {
      id: "slot_bath",
      xPct: 80,
      yPct: 60,
      heightPct: 24,
      skewDeg: -6,
      zIndex: 12,
      floorShadowScale: 1.0,
      allow: ["bidet", "softener"],
    },
  ],
  "84a": [
    {
      id: "slot_living_window",
      xPct: 48,
      yPct: 70,
      heightPct: 30,
      skewDeg: -6,
      zIndex: 12,
      floorShadowScale: 1.1,
      allow: ["air", "massage", "dehumidifier"],
    },
    {
      id: "slot_kitchen_counter",
      xPct: 65,
      yPct: 34,
      heightPct: 22,
      skewDeg: -6,
      zIndex: 10,
      floorShadowScale: 0.9,
      allow: ["purifier", "induction", "food-waste", "onebody"],
    },
    {
      id: "slot_master_bed",
      xPct: 25,
      yPct: 38,
      heightPct: 24,
      skewDeg: 0,
      zIndex: 8,
      floorShadowScale: 0.9,
      allow: ["air", "mattress", "massage-bed", "style"],
    },
    {
      id: "slot_common_bath",
      xPct: 77,
      yPct: 63,
      heightPct: 20,
      skewDeg: -6,
      zIndex: 11,
      floorShadowScale: 1.0,
      allow: ["bidet", "softener"],
    },
  ],
};

SCENE_SLOTS.apt84 = SCENE_SLOTS["84a"];

export function remapSlotToCrop(
  slot: SceneSlot,
  cropBox: SceneCropBox,
  origWidth = ORIGINAL_SCENE_WIDTH,
  origHeight = ORIGINAL_SCENE_HEIGHT
): SceneSlot {
  const xPx = (slot.xPct / 100) * origWidth;
  const yPx = (slot.yPct / 100) * origHeight;

  const newXPct = ((xPx - cropBox.left) / cropBox.width) * 100;
  const newYPct = ((yPx - cropBox.top) / cropBox.height) * 100;
  const newHeightPct = (slot.heightPct * origHeight) / cropBox.height;

  return {
    ...slot,
    xPct: Math.round(newXPct * 10) / 10,
    yPct: Math.round(newYPct * 10) / 10,
    heightPct: Math.round(newHeightPct * 10) / 10,
  };
}

export function getSceneSlots(housingTypeId: string): SceneSlot[] {
  const baseSlots = SCENE_SLOTS[housingTypeId] || SCENE_SLOTS["84a"] || [];
  const crop = getCropBox(housingTypeId);
  return baseSlots.map((slot) => remapSlotToCrop(slot, crop));
}

export function getCategoryHeightScale(category: string): number {
  return CATEGORY_HEIGHT_SCALE[category] ?? 1.0;
}
