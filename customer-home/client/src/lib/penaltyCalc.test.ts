import { describe, expect, it } from "vitest";
import { computeRentalQuote } from "../../../shared/rentalQuote";

describe("Penalty Calculation & penaltyAt Verification", () => {
  it("computeRentalQuote의 penaltyAt 산식이 잔여 기간 및 약관 요율에 따라 정확히 일치한다", () => {
    const term = 60;
    const monthlyFee = 33900;

    const quote = computeRentalQuote({
      priceTable: {
        cells: {
          [`general:${term}:self`]: { monthlyFee },
        },
      } as any,
      term: 60,
      careType: "self",
    });

    expect(quote).not.toBeNull();
    expect(quote?.penaltyAt).toBeDefined();

    // 1. 0개월 사용 시 (계약 직후 해지)
    const penaltyAt0 = quote!.penaltyAt(0);
    const expected0 = Math.floor(60 * monthlyFee * 0.1);
    expect(penaltyAt0).toBe(expected0);
    expect(penaltyAt0).toBe(203400);

    // 2. 12개월 사용 시 (잔여 48개월)
    const penaltyAt12 = quote!.penaltyAt(12);
    const expected12 = Math.floor((60 - 12) * monthlyFee * 0.1);
    expect(penaltyAt12).toBe(expected12);
    expect(penaltyAt12).toBe(162720);

    // 3. 30개월 사용 시 (잔여 30개월)
    const penaltyAt30 = quote!.penaltyAt(30);
    const expected30 = Math.floor(30 * monthlyFee * 0.1);
    expect(penaltyAt30).toBe(expected30);
    expect(penaltyAt30).toBe(101700);

    // 4. 약정 만기 시점 (60개월 사용)
    const penaltyAt60 = quote!.penaltyAt(60);
    expect(penaltyAt60).toBe(0);

    // 5. 약정 만기 이후 (65개월 사용)
    const penaltyAt65 = quote!.penaltyAt(65);
    expect(penaltyAt65).toBe(0);
  });

  it("36개월 약정 조건에서도 penaltyAt 산식이 정밀하게 일치한다", () => {
    const term = 36;
    const monthlyFee = 45900;

    const quote = computeRentalQuote({
      priceTable: {
        cells: {
          [`general:${term}:visit`]: { monthlyFee },
        },
      } as any,
      term: 36,
      careType: "visit",
    });

    expect(quote).not.toBeNull();

    // 12개월 사용 시 잔여 24개월
    const penalty12 = quote!.penaltyAt(12);
    const expected = Math.floor(24 * monthlyFee * 0.1);
    expect(penalty12).toBe(expected);
    expect(penalty12).toBe(110160);

    // 만기 시 위약금 0원
    expect(quote!.penaltyAt(36)).toBe(0);
  });
});
