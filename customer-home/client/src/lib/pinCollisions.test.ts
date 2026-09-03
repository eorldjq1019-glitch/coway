import { describe, it, expect } from "vitest";
import { resolvePinCollisions, clamp, estimatePillWidth } from "./pinCollisions";

describe("M28b: 도면 핀 겹침 해소 및 클램프 알고리즘 검증 (pinCollisions.test.ts)", () => {
  it("1. 멀리 떨어진 핀은 오프셋 0 유지", () => {
    const pins = [
      { id: "purifier", x: 20, y: 30 },
      { id: "mattress", x: 80, y: 70 },
    ];
    const resolved = resolvePinCollisions(pins);
    expect(resolved[0].resolvedOffsetY).toBe(0);
    expect(resolved[1].resolvedOffsetY).toBe(0);
  });

  it("2. x, y가 겹치는 두 핀은 두 번째 핀에 24px 오프셋 적용", () => {
    const pins = [
      { id: "purifier", x: 45, y: 50 },
      { id: "induction", x: 47, y: 52 },
    ];
    const resolved = resolvePinCollisions(pins);
    expect(resolved[0].resolvedOffsetY).toBe(0);
    expect(resolved[1].resolvedOffsetY).toBe(24);
  });

  it("3. 세 핀이 연달아 겹칠 때 순차적으로 24px, 48px 적용", () => {
    const pins = [
      { id: "p1", x: 50, y: 50 },
      { id: "p2", x: 51, y: 51 },
      { id: "p3", x: 52, y: 52 },
    ];
    const resolved = resolvePinCollisions(pins);
    expect(resolved[0].resolvedOffsetY).toBe(0);
    expect(resolved[1].resolvedOffsetY).toBe(24);
    expect(resolved[2].resolvedOffsetY).toBe(48);
  });

  it("4. 핀 위치가 영역(0~100) 밖으로 나가지 않도록 clamp 동작 검증", () => {
    expect(clamp(-5, 0, 100)).toBe(0);
    expect(clamp(105, 0, 100)).toBe(100);
    expect(clamp(50, 0, 100)).toBe(50);

    const outPins = [
      { id: "out-left", x: -10, y: 50 },
      { id: "out-right", x: 120, y: 50 },
    ];
    const resolved = resolvePinCollisions(outPins, 8, 24, { minX: 5, maxX: 95 });
    expect(resolved[0].resolvedX).toBe(5);
    expect(resolved[1].resolvedX).toBe(95);
  });

  it("5. 핀 이름 길이에 따른 실제 pill 폭 추정 검증", () => {
    expect(estimatePillWidth("정수기")).toBe(3 * 7 + 28); // 49px
    expect(estimatePillWidth("공기청정기")).toBe(5 * 7 + 28); // 63px
    expect(estimatePillWidth("")).toBe(4 * 7 + 28); // 56px (기본값)
  });

  it("6. 빈 배열 안전 처리", () => {
    expect(resolvePinCollisions([])).toEqual([]);
  });
});
