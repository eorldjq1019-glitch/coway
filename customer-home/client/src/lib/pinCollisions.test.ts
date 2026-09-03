import { describe, it, expect } from "vitest";
import { resolvePinCollisions } from "./pinCollisions";

describe("M28: 도면 핀 겹침 해소 알고리즘 검증 (pinCollisions.test.ts)", () => {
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

  it("4. 빈 배열 안전 처리", () => {
    expect(resolvePinCollisions([])).toEqual([]);
  });
});
