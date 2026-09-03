import { describe, expect, it } from "vitest";
import {
  isDimensionsValid,
  calculatePixelScale,
  calculateProductPixelSize,
  RoomPlacerHistory,
  CalibrationData,
} from "./roomPlacer";
import { SizeCompareOverlay } from "../components/home/1an/SizeCompareOverlay";

describe("M22: 우리 집 사진에 놓아보기 로직 검증 (roomPlacer.test.ts)", () => {
  it("1. 기준 2점→축척 계산: 픽셀 거리 대비 실제 mm 축척이 정확히 산출된다", () => {
    // 1000px 거리가 실제 2,000mm인 문
    const calib: CalibrationData = {
      p1: { x: 100, y: 0 },
      p2: { x: 100, y: 1000 },
      realMm: 2000,
    };
    const scale = calculatePixelScale(calib);
    expect(scale).toBe(0.5); // 1000px / 2000mm = 0.5 px/mm

    // 높이 400mm 제품의 픽셀 크기
    const size = calculateProductPixelSize(
      { widthMm: 200, heightMm: 400, depthMm: 300 },
      1000,
      calib
    );
    expect(size.referenceOnly).toBe(false);
    expect(size.width).toBe(100); // 200 * 0.5
    expect(size.height).toBe(200); // 400 * 0.5
  });

  it("2. 치수 없음: 기준 단계 생략 및 사진 폭의 25% 기본 크기, referenceOnly 플래그가 true이다", () => {
    const canvasWidth = 800;
    const size = calculateProductPixelSize(undefined, canvasWidth, null);

    expect(size.referenceOnly).toBe(true);
    expect(size.width).toBe(200); // 800 * 0.25 = 200px
    expect(size.height).toBe(260); // 200 * 1.3 = 260px
  });

  it("3. 치수 일부만 있음: 세 값 중 하나라도 없으면 '없음'으로 엄격 취급된다", () => {
    // 높이만 있는 경우
    expect(isDimensionsValid({ heightMm: 385 })).toBe(false);
    // 가로와 깊이만 있고 높이가 없는 경우
    expect(isDimensionsValid({ widthMm: 180, depthMm: 340 })).toBe(false);
    // 음수가 포함된 경우
    expect(isDimensionsValid({ widthMm: -180, heightMm: 385, depthMm: 340 })).toBe(false);

    // 완전한 세 값
    expect(isDimensionsValid({ widthMm: 180, heightMm: 385, depthMm: 340 })).toBe(true);
  });

  it("4. 되돌리기 (Undo): 이전 배치 상태로 정확히 롤백된다", () => {
    const history = new RoomPlacerHistory([]);

    const item1 = {
      id: "1",
      productId: "p1",
      name: "정수기",
      imageUrl: "w.jpg",
      x: 100,
      y: 100,
      width: 50,
      height: 100,
      rotation: 0,
      referenceOnly: false,
    };

    history.push([item1]);

    const item2 = { ...item1, id: "2", x: 200 };
    history.push([item1, item2]);

    // 되돌리기 1회 -> item1만 남음
    const reverted1 = history.undo();
    expect(reverted1).toHaveLength(1);
    expect(reverted1?.[0].id).toBe("1");

    // 되돌리기 2회 -> 빈 배열
    const reverted2 = history.undo();
    expect(reverted2).toHaveLength(0);

    // 더 이상 되돌릴 것이 없으면 null
    expect(history.undo()).toBeNull();
  });

  it("5. SizeCompareOverlay: 치수(dimensions) 없으면 null 반환 (렌더 안 함)", () => {
    // 1. 치수 없는 제품 -> SizeCompareOverlay null 반환
    const resNoDims = SizeCompareOverlay({ product: { id: "p1" } });
    expect(resNoDims).toBeNull();

    // 2. 치수 일부만 있는 제품 -> SizeCompareOverlay null 반환
    const resPartialDims = SizeCompareOverlay({ product: { id: "p2", dimensions: { heightMm: 385 } } });
    expect(resPartialDims).toBeNull();

    // 3. 치수 유효성 검사 -> 완전한 치수만 렌더 허용
    expect(isDimensionsValid(undefined)).toBe(false);
    expect(isDimensionsValid({ heightMm: 385 })).toBe(false);
    expect(isDimensionsValid({ widthMm: 180, depthMm: 340, heightMm: 385 })).toBe(true);
  });
});
