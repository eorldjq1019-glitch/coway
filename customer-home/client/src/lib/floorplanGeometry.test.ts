import { describe, it, expect } from "vitest";
import {
  paddedToOriginalPercent,
  originalToPaddedPercent,
  FLOORPLAN_DIMENSIONS,
} from "../../../shared/floorplanGeometry";
import { FLOORPLAN_PINS } from "../../../shared/floorplanPins";

describe("M39: floorplanGeometry 변환 및 핀 범위 검증", () => {
  it("1. 변환 왕복(Round-trip) 정밀도 검증", () => {
    const testPoints = [
      { x: 20, y: 25 },
      { x: 50, y: 50 },
      { x: 75, y: 60 },
      { x: 30, y: 80 },
    ];

    for (const pt of testPoints) {
      const orig = paddedToOriginalPercent(pt.x, pt.y);
      const back = originalToPaddedPercent(orig.x, orig.y);
      expect(Math.abs(back.x - pt.x)).toBeLessThanOrEqual(0.1);
      expect(Math.abs(back.y - pt.y)).toBeLessThanOrEqual(0.1);
    }
  });

  it("2. 모든 주거 형태(studio, tworoom, apt84) 핀이 원본 도면 범위(0~100%) 내에 존재", () => {
    const housingTypes = ["studio", "tworoom", "apt84"] as const;

    for (const ht of housingTypes) {
      const pins = FLOORPLAN_PINS[ht];
      expect(pins.length).toBeGreaterThanOrEqual(7);

      for (const pin of pins) {
        const converted = paddedToOriginalPercent(pin.x, pin.y);
        expect(converted.x).toBeGreaterThan(0);
        expect(converted.x).toBeLessThan(100);
        expect(converted.y).toBeGreaterThan(0);
        expect(converted.y).toBeLessThan(100);
      }
    }
  });

  it("3. 경계값 매핑: 원본의 (0,0)과 (100,100)이 Padded 내부 오프셋에 정확히 대응", () => {
    const paddedZero = originalToPaddedPercent(0, 0);
    const expectedXZero = (FLOORPLAN_DIMENSIONS.OFFSET_X / FLOORPLAN_DIMENSIONS.PADDED_WIDTH) * 100;
    const expectedYZero = (FLOORPLAN_DIMENSIONS.OFFSET_Y / FLOORPLAN_DIMENSIONS.PADDED_HEIGHT) * 100;

    expect(paddedZero.x).toBeCloseTo(expectedXZero, 1);
    expect(paddedZero.y).toBeCloseTo(expectedYZero, 1);

    const paddedMax = originalToPaddedPercent(100, 100);
    const expectedXMax = ((FLOORPLAN_DIMENSIONS.OFFSET_X + FLOORPLAN_DIMENSIONS.ORIGINAL_WIDTH) / FLOORPLAN_DIMENSIONS.PADDED_WIDTH) * 100;
    const expectedYMax = ((FLOORPLAN_DIMENSIONS.OFFSET_Y + FLOORPLAN_DIMENSIONS.ORIGINAL_HEIGHT) / FLOORPLAN_DIMENSIONS.PADDED_HEIGHT) * 100;

    expect(paddedMax.x).toBeCloseTo(expectedXMax, 1);
    expect(paddedMax.y).toBeCloseTo(expectedYMax, 1);
  });
});
