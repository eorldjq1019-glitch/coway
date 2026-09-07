import { describe, it, expect } from "vitest";
import { ROOM_ANCHORS, resolveAnchor, getAnchoredUniformScale, isStandType } from "./roomAnchors";

describe("C6: roomAnchors resolution and anchored uniform scale", () => {
  it("1. ROOM_ANCHORS에 15개 방x제품 앵커가 정확한 좌표로 정의되어 있다", () => {
    expect(Object.keys(ROOM_ANCHORS)).toHaveLength(15);

    expect(ROOM_ANCHORS["studio-bidet"]).toEqual({ bottomY: 72, centerX: 77, widthPct: 22 });
    expect(ROOM_ANCHORS["tworoom-bidet"]).toEqual({ bottomY: 62, centerX: 52, widthPct: 36 });
    expect(ROOM_ANCHORS["apt84-bidet"]).toEqual({ bottomY: 67, centerX: 53, widthPct: 22 });

    expect(ROOM_ANCHORS["studio-induction"]).toEqual({ bottomY: 79, centerX: 45, widthPct: 55 });
    expect(ROOM_ANCHORS["tworoom-induction"]).toEqual({ bottomY: 71, centerX: 60, widthPct: 45 });
    expect(ROOM_ANCHORS["apt84-induction"]).toEqual({ bottomY: 61, centerX: 50, widthPct: 45 });

    expect(ROOM_ANCHORS["studio-purifier"]).toEqual({ bottomY: 82, centerX: 40, widthPct: 28 });
    expect(ROOM_ANCHORS["studio-purifier-stand"]).toEqual({ bottomY: 86, centerX: 35, widthPct: 24 });
    expect(ROOM_ANCHORS["tworoom-purifier"]).toEqual({ bottomY: 80, centerX: 40, widthPct: 28 });
    expect(ROOM_ANCHORS["tworoom-purifier-stand"]).toEqual({ bottomY: 88, centerX: 35, widthPct: 24 });
    expect(ROOM_ANCHORS["apt84-purifier"]).toEqual({ bottomY: 64, centerX: 55, widthPct: 18 });
    expect(ROOM_ANCHORS["apt84-purifier-stand"]).toEqual({ bottomY: 90, centerX: 30, widthPct: 22 });

    expect(ROOM_ANCHORS["studio-softener"]).toEqual({ bottomY: 60, centerX: 45, widthPct: 10 });
    expect(ROOM_ANCHORS["tworoom-softener"]).toEqual({ bottomY: 69, centerX: 25, widthPct: 12 });
    expect(ROOM_ANCHORS["apt84-softener"]).toEqual({ bottomY: 73, centerX: 40, widthPct: 12 });
  });

  it("2. isStandType: 스탠드 판정 3케이스 (매니페스트 subtype, 이름 스탠드/stand, 일반/탁상형)", () => {
    // 케이스 1: subtype이 스탠드형
    expect(isStandType({ subtype: "스탠드형", name: "냉온정수기" })).toBe(true);
    expect(isStandType({ subtype: "스탠드" })).toBe(true);

    // 케이스 2: 이름에 '스탠드' 또는 'stand' 포함
    expect(isStandType({ name: "RO 직수 스탠드" })).toBe(true);
    expect(isStandType({ displayName: "Coway Stand Ice" })).toBe(true);
    expect(isStandType("CHP-5700R 스탠드형")).toBe(true);
    expect(isStandType("purifier-stand")).toBe(true);

    // 케이스 3: 일반/탁상형 또는 미지정 모델 -> false
    expect(isStandType({ subtype: "데스크형", name: "아이콘 얼음정수기" })).toBe(false);
    expect(isStandType({ name: "나노직수 정수기", model: "P-3100" })).toBe(false);
    expect(isStandType(null)).toBe(false);
    expect(isStandType(undefined)).toBe(false);
  });

  it("3. resolveAnchor: 주거형 x 슬러그별 앵커 및 전 주거형 스탠드 앵커 매핑", () => {
    expect(resolveAnchor("studio", "bidet")).toEqual({ bottomY: 72, centerX: 77, widthPct: 22 });
    expect(resolveAnchor("tworoom", "bidet")).toEqual({ bottomY: 62, centerX: 52, widthPct: 36 });
    expect(resolveAnchor("apt84", "bidet")).toEqual({ bottomY: 67, centerX: 53, widthPct: 22 });

    expect(resolveAnchor("studio", "induction")).toEqual({ bottomY: 79, centerX: 45, widthPct: 55 });
    expect(resolveAnchor("tworoom", "induction")).toEqual({ bottomY: 71, centerX: 60, widthPct: 45 });
    expect(resolveAnchor("apt84", "induction")).toEqual({ bottomY: 61, centerX: 50, widthPct: 45 });

    // 탁상형 정수기: 기존 상판 앵커
    expect(resolveAnchor("studio", "purifier", false)).toEqual({ bottomY: 82, centerX: 40, widthPct: 28 });
    expect(resolveAnchor("tworoom", "purifier", false)).toEqual({ bottomY: 80, centerX: 40, widthPct: 28 });
    expect(resolveAnchor("apt84", "purifier", false)).toEqual({ bottomY: 64, centerX: 55, widthPct: 18 });

    // 스탠드형 정수기: 전 주거형 바닥 앵커 적용 (studio: 86/35/24, tworoom: 88/35/24, apt84: 90/30/22)
    expect(resolveAnchor("studio", "purifier", true)).toEqual({ bottomY: 86, centerX: 35, widthPct: 24 });
    expect(resolveAnchor("tworoom", "purifier", true)).toEqual({ bottomY: 88, centerX: 35, widthPct: 24 });
    expect(resolveAnchor("apt84", "purifier", true)).toEqual({ bottomY: 90, centerX: 30, widthPct: 22 });

    // 모델 객체 직접 전달 시에도 스탠드 앵커 판정
    expect(resolveAnchor("apt84", "purifier", { subtype: "스탠드형" })).toEqual({ bottomY: 90, centerX: 30, widthPct: 22 });
    expect(resolveAnchor("studio", "purifier", { name: "직수 스탠드" })).toEqual({ bottomY: 86, centerX: 35, widthPct: 24 });
  });

  it("4. 공기청정기 등 기타 가전은 스탠드 플래그와 무관하게 기본 바닥 앵커를 유지한다", () => {
    expect(resolveAnchor("studio", "air", true)).toEqual({ bottomY: 78, centerX: 50, widthPct: null });
    expect(resolveAnchor("tworoom", "air", false)).toEqual({ bottomY: 78, centerX: 50, widthPct: null });
    expect(resolveAnchor("apt84", "air", { subtype: "스탠드형" })).toEqual({ bottomY: 78, centerX: 50, widthPct: null });
  });

  it("5. resolveAnchor: 표에 없는 방(바닥 제품)은 기본 앵커(78, 50, null)로 폴백한다", () => {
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
