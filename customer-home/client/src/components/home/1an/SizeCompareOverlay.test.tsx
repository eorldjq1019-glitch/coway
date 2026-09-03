import { describe, expect, it } from "vitest";
import { SizeCompareOverlay } from "./SizeCompareOverlay";
import { isDimensionsValid } from "@/lib/roomPlacer";

describe("M22: 실제 크기 비교 오버레이 검증 (SizeCompareOverlay.test.tsx)", () => {
  it("1. 치수 없으면 렌더 안 함: dimensions가 없는 제품은 컴포넌트를 전혀 렌더하지 않는다 (null 반환)", () => {
    const res = SizeCompareOverlay({ product: { id: "p1" } });
    expect(res).toBeNull();
  });

  it("2. 치수 일부만 있어도 렌더 안 함: dimensions가 불완전하면(예: 높이만 있음) null을 반환한다", () => {
    const res = SizeCompareOverlay({ product: { id: "p2", dimensions: { heightMm: 385 } } });
    expect(res).toBeNull();
  });

  it("3. 치수 유효성 검증: 완전한 dimensions 세 값이 모두 양수일 때만 렌더를 허용한다", () => {
    expect(isDimensionsValid(undefined)).toBe(false);
    expect(isDimensionsValid({ heightMm: 385 })).toBe(false);
    expect(isDimensionsValid({ widthMm: 180, depthMm: 340, heightMm: 385 })).toBe(true);
  });
});
