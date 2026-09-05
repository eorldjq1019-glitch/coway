import { describe, it, expect } from "vitest";
import { calculateRentalPenalty } from "../components/portal/PortalPenaltyCalculator.js";

describe("M46b: 위약금 산정 로직 무결성 및 폴백 제거 검증 (penaltyCalc.test.ts)", () => {
  it("quote 또는 penaltyAt이 없으면 null을 반환하여 임의 10% 폴백 산식을 방지한다", () => {
    // 1. quote가 null인 경우 -> null 반환
    const resNullQuote = calculateRentalPenalty(null, 12, 60, 100000);
    expect(resNullQuote).toBeNull();

    // 2. quote가 undefined인 경우 -> null 반환
    const resUndefQuote = calculateRentalPenalty(undefined, 12, 60, 100000);
    expect(resUndefQuote).toBeNull();

    // 3. quote는 있으나 penaltyAt 함수가 없는 경우 -> null 반환
    const resNoPenaltyAt = calculateRentalPenalty({} as any, 12, 60, 100000);
    expect(resNoPenaltyAt).toBeNull();
  });

  it("penaltyAt 산식 함수가 존재하면 정상적으로 위약금과 등록비 반환금을 계산한다", () => {
    const mockQuote = {
      penaltyAt: (usedMonths: number) => {
        const remainingMonths = Math.max(0, 60 - usedMonths);
        return remainingMonths * 3000;
      },
    };

    // 12개월 사용, 약정 60개월, 면제 등록비 100,000원
    // 잔여 개월: 48개월
    // rentalPenalty: 48 * 3000 = 144,000원
    // registrationRecovery: Math.round(100000 * (48 / 60)) = 80,000원
    // total: 224,000원
    const res = calculateRentalPenalty(mockQuote, 12, 60, 100000);
    expect(res).not.toBeNull();
    expect(res?.rentalPenalty).toBe(144000);
    expect(res?.registrationRecovery).toBe(80000);
    expect(res?.totalEstimatedPenalty).toBe(224000);
  });
});
