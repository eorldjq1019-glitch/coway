import { describe, it, expect } from "vitest";
import { ROOM_ANCHORS, resolveAnchor, getAnchoredUniformScale } from "./roomAnchors";

describe("C6: roomAnchors resolution and anchored uniform scale", () => {
  it("1. ROOM_ANCHORS에 13개 방x제품 앵커가 정확한 좌표로 정의되어 있다", () => {
    expect(Object.keys(ROOM_ANCHORS)).toHaveLength(13);

    expect(ROOM_ANCHORS["studio-bidet"]).toEqual({ bottomY: 72, centerX: 77, widthPct: 22 });
    expect(ROOM_ANCHORS["tworoom-bidet"]).toEqual({ bottomY: 62, centerX: 52, widthPct: 36 });
    expect(ROOM_ANCHORS["apt84-bidet"]).toEqual({ bottomY: 67, centerX: 53, widthPct: 22 });

    expect(ROOM_ANCHORS["studio-induction"]).toEqual({ bottomY: 79, centerX: 45, widthPct: 55 });
    expect(ROOM_ANCHORS["tworoom-induction"]).toEqual({ bottomY: 71, centerX: 60, widthPct: 45 });
    expect(ROOM_ANCHORS["apt84-induction"]).toEqual({ bottomY: 61, centerX: 50, widthPct: 45 });

    expect(ROOM_ANCHORS["studio-purifier"]).toEqual({ bottomY: 82, centerX: 40, widthPct: 28 });
    expect(ROOM_ANCHORS["tworoom-purifier"]).toEqual({ bottomY: 80, centerX: 40, widthPct: 28 });
    expect(ROOM_ANCHORS["apt84-purifier"]).toEqual({ bottomY: 64, centerX: 55, widthPct: 18 });
    expect(ROOM_ANCHORS["tworoom-purifier-stand"]).toEqual({ bottomY: 88, centerX: 35, widthPct: 24 });

    expect(ROOM_ANCHORS["studio-softener"]).toEqual({ bottomY: 60, centerX: 45, widthPct: 10 });
    expect(ROOM_ANCHORS["tworoom-softener"]).toEqual({ bottomY: 69, centerX: 25, widthPct: 12 });
    expect(ROOM_ANCHORS["apt84-softener"]).toEqual({ bottomY: 73, centerX: 40, widthPct: 12 });
  });

  it("2. resolveAnchor: 주거형 x 슬러그별 앵커를 올바르게 매핑한다", () => {
    expect(resolveAnchor("studio", "bidet")).toEqual({ bottomY: 72, centerX: 77, widthPct: 22 });
    expect(resolveAnchor("tworoom", "bidet")).toEqual({ bottomY: 62, centerX: 52, widthPct: 36 });
    expect(resolveAnchor("apt84", "bidet")).toEqual({ bottomY: 67, centerX: 53, widthPct: 22 });

    expect(resolveAnchor("studio", "induction")).toEqual({ bottomY: 79, centerX: 45, widthPct: 55 });
    expect(resolveAnchor("tworoom", "induction")).toEqual({ bottomY: 71, centerX: 60, widthPct: 45 });
    expect(resolveAnchor("apt84", "induction")).toEqual({ bottomY: 61, centerX: 50, widthPct: 45 });

    // 정수기 탁상형 vs 스탠드형
    expect(resolveAnchor("tworoom", "purifier", false)).toEqual({ bottomY: 80, centerX: 40, widthPct: 28 });
    expect(resolveAnchor("tworoom", "purifier", true)).toEqual({ bottomY: 88, centerX: 35, widthPct: 24 });
    expect(resolveAnchor("studio", "purifier", true)).toEqual({ bottomY: 82, centerX: 40, widthPct: 28 });
  });

  it("3. resolveAnchor: 표에 없는 방(바닥 제품)은 기본 앵커(78, 50, null)로 폴백한다", () => {
    expect(resolveAnchor("studio", "air")).toEqual({ bottomY: 78, centerX: 50, widthPct: null });
    expect(resolveAnchor("tworoom", "mattress")).toEqual({ bottomY: 78, centerX: 50, widthPct: null });
    expect(resolveAnchor("apt84", "massage")).toEqual({ bottomY: 78, centerX: 50, widthPct: null });
    expect(resolveAnchor("unknown", "unknown")).toEqual({ bottomY: 78, centerX: 50, widthPct: null });
  });

  it("4. getAnchoredUniformScale: 지정된 widthPct를 정확한 내용 영역 폭으로 변환한다", () => {
    const containWidth = 500;
    const widthPct = 28; // 28% of 500 = 140px
    const res = getAnchoredUniformScale("products/purifier.webp", containWidth, widthPct);

    expect(res.targetType).toBe("width");
    expect(res.contentWidth).toBe(140);
    expect(res.targetDimension).toBe(140);
    expect(res.style.transformOrigin).toBe("center bottom");
    expect(res.style.transform).toContain("scale(");
    expect(res.style.transform).toContain("translate(");
  });
});
