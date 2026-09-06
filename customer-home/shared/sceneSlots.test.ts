import { describe, it, expect } from "vitest";
import { SCENE_SLOTS, getSceneSlots } from "./sceneSlots";
import { SCENE_UNIT_POLYGON, isPointInPolygon } from "./sceneCrops";

const VALID_CATEGORIES = new Set([
  "purifier",
  "air",
  "bidet",
  "mattress",
  "softener",
  "massage",
  "onebody",
  "style",
  "food-waste",
  "induction",
  "humidifier",
  "dehumidifier",
  "aircon",
  "bed-frame",
  "massage-bed",
]);

describe("Scene Slots Definition (M51)", () => {
  const rooms = ["studio", "tworoom", "84a"];

  it("각 방마다 슬롯이 최소 3개 이상 존재한다", () => {
    for (const room of rooms) {
      const slots = getSceneSlots(room);
      expect(slots.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("모든 슬롯의 좌표(xPct, yPct)와 높이(heightPct)가 0~100 범위 내에 있다", () => {
    for (const room of rooms) {
      const slots = getSceneSlots(room);
      for (const slot of slots) {
        expect(slot.xPct).toBeGreaterThanOrEqual(0);
        expect(slot.xPct).toBeLessThanOrEqual(100);
        expect(slot.yPct).toBeGreaterThanOrEqual(0);
        expect(slot.yPct).toBeLessThanOrEqual(100);
        expect(slot.heightPct).toBeGreaterThan(0);
        expect(slot.heightPct).toBeLessThanOrEqual(100);
      }
    }
  });

  it("같은 방 내 슬롯 간 최소 거리가 8% 이상이다", () => {
    for (const room of rooms) {
      const slots = getSceneSlots(room);
      for (let i = 0; i < slots.length; i++) {
        for (let j = i + 1; j < slots.length; j++) {
          const s1 = slots[i]!;
          const s2 = slots[j]!;
          const dist = Math.hypot(s1.xPct - s2.xPct, s1.yPct - s2.yPct);
          expect(dist).toBeGreaterThanOrEqual(8);
        }
      }
    }
  });

  it("모든 슬롯의 allow 카테고리가 매니페스트 15종 내에 포함된다", () => {
    for (const room of rooms) {
      const slots = getSceneSlots(room);
      for (const slot of slots) {
        expect(slot.allow.length).toBeGreaterThan(0);
        for (const cat of slot.allow) {
          expect(VALID_CATEGORIES.has(cat)).toBe(true);
        }
      }
    }
  });

  it("모든 슬롯이 세대 다각형(SCENE_UNIT_POLYGON) 내부에 위치한다", () => {
    for (const room of rooms) {
      const slots = getSceneSlots(room);
      const polygon = SCENE_UNIT_POLYGON[room] || SCENE_UNIT_POLYGON["84a"];
      for (const slot of slots) {
        const inside = isPointInPolygon([slot.xPct, slot.yPct], polygon);
        expect(inside).toBe(true);
      }
    }
  });

  it("다각형 외부 좌표(예: xPct: 1, yPct: 1)를 가진 슬롯은 검사에 실패한다 (대조 케이스)", () => {
    for (const room of rooms) {
      const polygon = SCENE_UNIT_POLYGON[room] || SCENE_UNIT_POLYGON["84a"];
      const outsideSlot = { xPct: 1, yPct: 1 };
      const inside = isPointInPolygon([outsideSlot.xPct, outsideSlot.yPct], polygon);
      expect(inside).toBe(false);
    }
  });
});
