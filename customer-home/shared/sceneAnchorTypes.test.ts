import { describe, it, expect } from "vitest";
import {
  sceneAnchorSchema,
  sceneAnchorKeySchema,
  clampSizeScale,
  snapPercent,
  SIZE_SCALE_DEFAULT,
} from "./sceneAnchorTypes";

describe("S1: 실사 뷰 앵커 스키마", () => {
  it("1. 정상 값은 통과한다", () => {
    expect(sceneAnchorSchema.safeParse({ bottomY: 82, centerX: 40, widthPct: 28 }).success).toBe(true);
    expect(sceneAnchorSchema.safeParse({ bottomY: 20, centerX: 2, widthPct: 5 }).success).toBe(true);
  });

  it("2. bottomY 범위를 벗어나면 거절한다", () => {
    expect(sceneAnchorSchema.safeParse({ bottomY: 19, centerX: 40, widthPct: 28 }).success).toBe(false);
    expect(sceneAnchorSchema.safeParse({ bottomY: 99, centerX: 40, widthPct: 28 }).success).toBe(false);
  });

  it("3. centerX 범위를 벗어나면 거절한다", () => {
    expect(sceneAnchorSchema.safeParse({ bottomY: 82, centerX: 1, widthPct: 28 }).success).toBe(false);
    expect(sceneAnchorSchema.safeParse({ bottomY: 82, centerX: 99, widthPct: 28 }).success).toBe(false);
  });

  it("4. widthPct 범위를 벗어나면 거절한다", () => {
    expect(sceneAnchorSchema.safeParse({ bottomY: 82, centerX: 40, widthPct: 4 }).success).toBe(false);
    expect(sceneAnchorSchema.safeParse({ bottomY: 82, centerX: 40, widthPct: 81 }).success).toBe(false);
  });

  it("5. 앵커 키는 <주거형>-<카테고리> 형식만 받는다", () => {
    expect(sceneAnchorKeySchema.safeParse("studio-bidet").success).toBe(true);
    expect(sceneAnchorKeySchema.safeParse("apt84-purifier-stand").success).toBe(true);
    expect(sceneAnchorKeySchema.safeParse("villa-bidet").success).toBe(false);
    expect(sceneAnchorKeySchema.safeParse("studio").success).toBe(false);
    expect(sceneAnchorKeySchema.safeParse("studio-").success).toBe(false);
    expect(sceneAnchorKeySchema.safeParse("studio-BIDET").success).toBe(false);
  });

  it("6. 크기 배율은 범위 밖이거나 숫자가 아니면 안전한 값으로 좁힌다", () => {
    expect(clampSizeScale(1.4)).toBe(1.4);
    expect(clampSizeScale(0.1)).toBe(0.5);
    expect(clampSizeScale(9)).toBe(2);
    expect(clampSizeScale("1.2")).toBe(SIZE_SCALE_DEFAULT);
    expect(clampSizeScale(undefined)).toBe(SIZE_SCALE_DEFAULT);
    expect(clampSizeScale(Number.NaN)).toBe(SIZE_SCALE_DEFAULT);
  });

  it("7. 드래그 좌표는 0.5% 단위로 맞춘다", () => {
    expect(snapPercent(40.24)).toBe(40);
    expect(snapPercent(40.26)).toBe(40.5);
    expect(snapPercent(40.74)).toBe(40.5);
    expect(snapPercent(40.76)).toBe(41);
  });
});
