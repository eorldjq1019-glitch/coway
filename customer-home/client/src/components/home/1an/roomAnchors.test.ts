import { describe, it, expect } from "vitest";
import { ROOM_ANCHORS, resolveAnchor, getAnchoredUniformScale, isStandType, resolveUniformTarget } from "./roomAnchors";

const EXPECTED_48: Record<string, { bottomY: number; centerX: number; widthPct: number }> = {
  "studio-bidet": { bottomY: 72, centerX: 77, widthPct: 22 },
  "tworoom-bidet": { bottomY: 62, centerX: 52, widthPct: 36 },
  "apt84-bidet": { bottomY: 67, centerX: 53, widthPct: 22 },
  "studio-induction": { bottomY: 79, centerX: 45, widthPct: 55 },
  "tworoom-induction": { bottomY: 71, centerX: 60, widthPct: 45 },
  "apt84-induction": { bottomY: 65, centerX: 50, widthPct: 42 },
  "studio-purifier": { bottomY: 82, centerX: 40, widthPct: 28 },
  // 2026-09-08 스탠드 전용 배경 교체에 맞춰 조정
  "studio-purifier-stand": { bottomY: 90, centerX: 58, widthPct: 26 },
  "tworoom-purifier": { bottomY: 80, centerX: 40, widthPct: 28 },
  "tworoom-purifier-stand": { bottomY: 88, centerX: 35, widthPct: 24 },
  "apt84-purifier": { bottomY: 64, centerX: 55, widthPct: 18 },
  "apt84-purifier-stand": { bottomY: 88, centerX: 62, widthPct: 24 },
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

  it("3. resolveAnchor: 84a 폴리시 (스탠드 88/62/24, 인덕션 65/50/42) 및 전 주거형 스탠드 앵커", () => {
    expect(resolveAnchor("apt84", "induction")).toEqual({ bottomY: 65, centerX: 50, widthPct: 42 });
    expect(resolveAnchor("apt84", "purifier", true)).toEqual({ bottomY: 88, centerX: 62, widthPct: 24 });
    expect(resolveAnchor("apt84", "purifier", false)).toEqual({ bottomY: 64, centerX: 55, widthPct: 18 });
    expect(resolveAnchor("studio", "purifier", true)).toEqual({ bottomY: 90, centerX: 58, widthPct: 26 });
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

  it("6. resolveUniformTarget: 눕는 4종(폭 58%) 및 일반(높이 34%) 5케이스 리터럴 검증", () => {
    expect(resolveUniformTarget("mattress")).toEqual({ mode: "width", pct: 58, maxContentWidthPct: 62 });
    expect(resolveUniformTarget("bed-frame")).toEqual({ mode: "width", pct: 58, maxContentWidthPct: 62 });
    expect(resolveUniformTarget("massage-bed")).toEqual({ mode: "width", pct: 58, maxContentWidthPct: 62 });
    expect(resolveUniformTarget("onebody")).toEqual({ mode: "width", pct: 58, maxContentWidthPct: 62 });
    expect(resolveUniformTarget("purifier")).toEqual({ mode: "height", pct: 34, maxContentWidthPct: 50 });
    expect(resolveUniformTarget("air")).toEqual({ mode: "height", pct: 34, maxContentWidthPct: 50 });
  });

  it("7. getAnchoredUniformScale: 375x812 스테이지 높이 기준 (세로/정사각/납작 결과 높이 목표 276 ± 2px)", () => {
    const target = { mode: "height" as const, pct: 34 };
    // Case 1: 세로로 긴 bbox (h=0.8, w=0.3) -> target 276, 결과 276
    const tall = getAnchoredUniformScale({ w: 0.3, h: 0.8, iw: 320, ih: 320, x: 0.35, y: 0.1 }, 375, target, 812);
    expect(tall.targetDimension).toBe(276);
    expect(tall.contentHeight).toBe(276);
    expect(tall.width).toBe(345);
    expect(tall.height).toBe(345);
    expect(Math.abs(tall.contentHeight - 276)).toBeLessThanOrEqual(2);

    // Case 2: 정사각 비율 bbox (h=0.7, w=0.4) -> target 276, 결과 276
    const square = getAnchoredUniformScale({ w: 0.4, h: 0.7, iw: 320, ih: 320, x: 0.3, y: 0.15 }, 375, target, 812);
    expect(square.targetDimension).toBe(276);
    expect(square.contentHeight).toBe(276);
    expect(Math.abs(square.contentHeight - 276)).toBeLessThanOrEqual(2);
  });

  it("8. C9 폭 상한 4케이스: 세로 긴 bbox·가로 넓은 bbox·눕는 제품·상한 경계", () => {
    // 1) 세로 긴 bbox: 상한 미적용 (capped=false, contentWidth <= 50%)
    const tall = getAnchoredUniformScale({ w: 0.3, h: 0.8, iw: 320, ih: 320, x: 0.35, y: 0.1 }, 375, { mode: "height", pct: 34 }, 812);
    expect(tall.capped).toBe(false);
    expect(tall.contentWidth).toBe(104);
    expect(tall.contentHeight).toBe(276);
    expect(tall.width).toBe(345);
    expect(tall.height).toBe(345);

    // 2) 가로 넓은 bbox: 50% 상한 적용 (187.5px 이하로 축소, capped=true)
    const wide = getAnchoredUniformScale({ w: 0.8, h: 0.4, iw: 320, ih: 320, x: 0.1, y: 0.3 }, 375, { mode: "height", pct: 34 }, 812);
    expect(wide.capped).toBe(true);
    expect(wide.contentWidth).toBe(187);
    expect(wide.contentHeight).toBe(94);
    expect(wide.width).toBe(234);
    expect(wide.height).toBe(234);
    expect(wide.contentWidth).toBeLessThanOrEqual(Math.floor(375 * 0.5));

    // 3) 눕는 제품: 폭 58% 목표, 62% 상한 (capped=false, 217px)
    const lying = getAnchoredUniformScale({ w: 0.8, h: 0.5, iw: 320, ih: 320, x: 0.1, y: 0.25 }, 375, resolveUniformTarget("mattress"), 812);
    expect(lying.capped).toBe(false);
    expect(lying.contentWidth).toBe(217);
    expect(lying.contentHeight).toBe(136);
    expect(lying.width).toBe(271);
    expect(lying.height).toBe(271);
    expect(lying.contentWidth).toBeLessThanOrEqual(Math.floor(375 * 0.62));

    // 4) 상한 경계: 50% 직전(187.3px -> false) 및 직후(188.0px -> true)
    const below = getAnchoredUniformScale({ w: 0.543, h: 0.8, iw: 320, ih: 320, x: 0.2, y: 0.1 }, 375, { mode: "height", pct: 34 }, 812);
    expect(below.capped).toBe(false);
    expect(below.contentWidth).toBe(187);

    const above = getAnchoredUniformScale({ w: 0.545, h: 0.8, iw: 320, ih: 320, x: 0.2, y: 0.1 }, 375, { mode: "height", pct: 34 }, 812);
    expect(above.capped).toBe(true);
    expect(above.contentWidth).toBe(187);
  });
});
