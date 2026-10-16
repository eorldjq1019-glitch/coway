import { describe, it, expect } from "vitest";
import { ribbonLayout, normalizeAngle, snapToCard } from "./ribbonMath";

describe("ribbonMath", () => {
  it("n=12, cardWidth=160 원통 반지름 및 각도 단계 계산 검증", () => {
    const { radius, angleStep } = ribbonLayout(12, 160);
    expect(angleStep).toBe(30);
    // r = (160 / 2) / tan(pi / 12) = 80 / tan(15 deg) = 80 / (2 - sqrt(3)) ~= 80 * 3.73205 ~= 298.56 -> 299
    expect(radius).toBe(299);
  });

  it("n <= 1 또는 잘못된 폭에 대한 안전 반환", () => {
    expect(ribbonLayout(1, 160)).toEqual({ radius: 0, angleStep: 0 });
    expect(ribbonLayout(0, 160)).toEqual({ radius: 0, angleStep: 0 });
    expect(ribbonLayout(12, 0)).toEqual({ radius: 0, angleStep: 0 });
  });

  it("각도 정규화 normalizeAngle 검증", () => {
    expect(normalizeAngle(0)).toBe(0);
    expect(normalizeAngle(360)).toBe(0);
    expect(normalizeAngle(450)).toBe(90);
    expect(normalizeAngle(-90)).toBe(270);
    expect(normalizeAngle(-370)).toBe(350);
  });

  it("가장 가까운 카드로 스냅 snapToCard 검증", () => {
    // n=12 (step=30도)
    expect(snapToCard(0, 12)).toBe(0);
    expect(snapToCard(14, 12)).toBe(0);
    expect(snapToCard(16, 12)).toBe(30);
    expect(snapToCard(44, 12)).toBe(30);
    expect(snapToCard(46, 12)).toBe(60);
    expect(snapToCard(-14, 12)).toBe(-0);
    expect(snapToCard(-16, 12)).toBe(-30);
  });
});
