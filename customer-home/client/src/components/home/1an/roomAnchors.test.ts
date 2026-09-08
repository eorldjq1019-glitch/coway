import { describe, it, expect } from "vitest";
import { ROOM_ANCHORS, resolveAnchor, getAnchoredUniformScale, isStandType } from "./roomAnchors";

const EXPECTED_48: Record<string, { bottomY: number; centerX: number; widthPct: number }> = {
  "studio-bidet": { bottomY: 72, centerX: 77, widthPct: 22 },
  "tworoom-bidet": { bottomY: 62, centerX: 52, widthPct: 36 },
  "apt84-bidet": { bottomY: 67, centerX: 53, widthPct: 22 },
  "studio-induction": { bottomY: 79, centerX: 45, widthPct: 55 },
  "tworoom-induction": { bottomY: 71, centerX: 60, widthPct: 45 },
  "apt84-induction": { bottomY: 65, centerX: 50, widthPct: 42 },
  "studio-purifier": { bottomY: 82, centerX: 40, widthPct: 28 },
  "studio-purifier-stand": { bottomY: 86, centerX: 35, widthPct: 24 },
  "tworoom-purifier": { bottomY: 80, centerX: 40, widthPct: 28 },
  "tworoom-purifier-stand": { bottomY: 88, centerX: 35, widthPct: 24 },
  "apt84-purifier": { bottomY: 64, centerX: 55, widthPct: 18 },
  "apt84-purifier-stand": { bottomY: 82, centerX: 28, widthPct: 20 },
  "studio-softener": { bottomY: 60, centerX: 45, widthPct: 10 },
  "tworoom-softener": { bottomY: 69, centerX: 25, widthPct: 12 },
  "apt84-softener": { bottomY: 73, centerX: 40, widthPct: 12 },
  "studio-air": { bottomY: 84, centerX: 30, widthPct: 24 },
  "tworoom-air": { bottomY: 84, centerX: 32, widthPct: 22 },
  "apt84-air": { bottomY: 83, centerX: 28, widthPct: 20 },
  "studio-aircon": { bottomY: 40, centerX: 50, widthPct: 40 },
  "tworoom-aircon": { bottomY: 38, centerX: 50, widthPct: 38 },
  "apt84-aircon": { bottomY: 36, centerX: 50, widthPct: 36 },
  "studio-bed-frame": { bottomY: 80, centerX: 50, widthPct: 62 },
  "tworoom-bed-frame": { bottomY: 78, centerX: 50, widthPct: 60 },
  "apt84-bed-frame": { bottomY: 78, centerX: 50, widthPct: 58 },
  "studio-dehumidifier": { bottomY: 84, centerX: 32, widthPct: 18 },
  "tworoom-dehumidifier": { bottomY: 84, centerX: 30, widthPct: 18 },
  "apt84-dehumidifier": { bottomY: 83, centerX: 28, widthPct: 16 },
  "studio-food-waste": { bottomY: 74, centerX: 50, widthPct: 16 },
  "tworoom-food-waste": { bottomY: 72, centerX: 50, widthPct: 15 },
  "apt84-food-waste": { bottomY: 70, centerX: 50, widthPct: 14 },
  "studio-humidifier": { bottomY: 76, centerX: 45, widthPct: 14 },
  "tworoom-humidifier": { bottomY: 74, centerX: 45, widthPct: 14 },
  "apt84-humidifier": { bottomY: 72, centerX: 45, widthPct: 13 },
  "studio-massage": { bottomY: 86, centerX: 45, widthPct: 40 },
  "tworoom-massage": { bottomY: 86, centerX: 48, widthPct: 38 },
  "apt84-massage": { bottomY: 85, centerX: 50, widthPct: 36 },
  "studio-massage-bed": { bottomY: 82, centerX: 50, widthPct: 58 },
  "tworoom-massage-bed": { bottomY: 80, centerX: 50, widthPct: 56 },
  "apt84-massage-bed": { bottomY: 80, centerX: 50, widthPct: 54 },
  "studio-mattress": { bottomY: 80, centerX: 50, widthPct: 60 },
  "tworoom-mattress": { bottomY: 78, centerX: 50, widthPct: 58 },
  "apt84-mattress": { bottomY: 78, centerX: 50, widthPct: 56 },
  "studio-onebody": { bottomY: 80, centerX: 50, widthPct: 60 },
  "tworoom-onebody": { bottomY: 78, centerX: 50, widthPct: 58 },
  "apt84-onebody": { bottomY: 78, centerX: 50, widthPct: 56 },
  "studio-style": { bottomY: 86, centerX: 70, widthPct: 22 },
  "tworoom-style": { bottomY: 86, centerX: 72, widthPct: 20 },
  "apt84-style": { bottomY: 85, centerX: 74, widthPct: 18 },
};

describe("C7: roomAnchors 48-key resolution and anchored scale", () => {
  it("1. ROOM_ANCHORS에 48개(16종 x 3주거형) 방x제품 앵커가 정확한 좌표로 정의되어 있다", () => {
    expect(Object.keys(ROOM_ANCHORS)).toHaveLength(48);
    for (const [key, expected] of Object.entries(EXPECTED_48)) {
      expect(ROOM_ANCHORS[key], `Anchor for key "${key}"`).toEqual(expected);
      expect(expected.centerX - expected.widthPct / 2).toBeGreaterThanOrEqual(0);
      expect(expected.centerX + expected.widthPct / 2).toBeLessThanOrEqual(100);
      expect(expected.bottomY).toBeGreaterThanOrEqual(35);
      expect(expected.bottomY).toBeLessThanOrEqual(95);
    }
  });

  it("2. isStandType: 스탠드 판정 3케이스 (매니페스트 subtype, 이름 스탠드/stand, 일반/탁상형)", () => {
    expect(isStandType({ subtype: "스탠드형", name: "냉온정수기" })).toBe(true);
    expect(isStandType({ subtype: "스탠드" })).toBe(true);
    expect(isStandType({ name: "RO 직수 스탠드" })).toBe(true);
    expect(isStandType({ displayName: "Coway Stand Ice" })).toBe(true);
    expect(isStandType("CHP-5700R 스탠드형")).toBe(true);
    expect(isStandType("purifier-stand")).toBe(true);
    expect(isStandType({ subtype: "데스크형", name: "아이콘 얼음정수기" })).toBe(false);
    expect(isStandType({ name: "나노직수 정수기", model: "P-3100" })).toBe(false);
    expect(isStandType(null)).toBe(false);
    expect(isStandType(undefined)).toBe(false);
  });

  it("3. resolveAnchor: 84a 폴리시 (스탠드 82/28/20, 인덕션 65/50/42) 및 전 주거형 스탠드 앵커", () => {
    expect(resolveAnchor("apt84", "induction")).toEqual({ bottomY: 65, centerX: 50, widthPct: 42 });
    expect(resolveAnchor("apt84", "purifier", true)).toEqual({ bottomY: 82, centerX: 28, widthPct: 20 });
    expect(resolveAnchor("apt84", "purifier", false)).toEqual({ bottomY: 64, centerX: 55, widthPct: 18 });
    expect(resolveAnchor("studio", "purifier", true)).toEqual({ bottomY: 86, centerX: 35, widthPct: 24 });
    expect(resolveAnchor("tworoom", "purifier", true)).toEqual({ bottomY: 88, centerX: 35, widthPct: 24 });
    expect(resolveAnchor("studio", "air")).toEqual({ bottomY: 84, centerX: 30, widthPct: 24 });
    expect(resolveAnchor("tworoom", "air")).toEqual({ bottomY: 84, centerX: 32, widthPct: 22 });
    expect(resolveAnchor("apt84", "air")).toEqual({ bottomY: 83, centerX: 28, widthPct: 20 });
  });

  it("4. resolveAnchor: null 폴백 없이 미등록 슬러그는 기본값(84, 50, 24) 반환", () => {
    const unknownRes = resolveAnchor("unknown", "unknown");
    expect(unknownRes).toEqual({ bottomY: 84, centerX: 50, widthPct: 24 });
    expect(unknownRes.widthPct).not.toBeNull();
  });

  it("5. getAnchoredUniformScale: scale() 제거 및 375 기준 baseW*scale 폭 리터럴 3케이스", () => {
    // Case 1: purifier (375 * 0.28 = 105 baseW)
    const c1 = getAnchoredUniformScale("products/purifier.webp", 375, 28);
    expect(c1.targetDimension).toBe(105);
    expect(c1.style.transform).not.toContain("scale(");
    expect(c1.style.transform).toContain("translate(");
    expect(c1.style.width).toBe(`${c1.width}px`);
    expect(c1.width).toBe(Math.round(105 * c1.scale));

    // Case 2: bidet (375 * 0.22 = 83 baseW)
    const c2 = getAnchoredUniformScale("products/bidet.webp", 375, 22);
    expect(c2.targetDimension).toBe(83);
    expect(c2.style.transform).not.toContain("scale(");
    expect(c2.style.width).toBe(`${c2.width}px`);
    expect(c2.width).toBe(Math.round(83 * c2.scale));

    // Case 3: air (375 * 0.24 = 90 baseW)
    const c3 = getAnchoredUniformScale("products/air.webp", 375, 24);
    expect(c3.targetDimension).toBe(90);
    expect(c3.style.transform).not.toContain("scale(");
    expect(c3.style.width).toBe(`${c3.width}px`);
    expect(c3.width).toBe(Math.round(90 * c3.scale));
  });
});
