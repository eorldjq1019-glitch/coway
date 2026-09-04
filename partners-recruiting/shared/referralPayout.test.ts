import { describe, expect, it } from "vitest";
import { computePayout } from "./referralPayout";

describe("computePayout", () => {
  it("returns null when rates is null or undefined", () => {
    expect(computePayout([{ category: "정수기", units: 1 }], null)).toBeNull();
    expect(computePayout([{ category: "정수기", units: 1 }], undefined)).toBeNull();
  });

  it("returns null when perUnitKrw is null and byCategory is empty", () => {
    expect(
      computePayout([{ category: "정수기", units: 1 }], { perUnitKrw: null, byCategory: {} })
    ).toBeNull();
  });

  it("calculates 0 units correctly (0건)", () => {
    const res = computePayout([{ category: "정수기", units: 0 }], { perUnitKrw: 50000 });
    expect(res).not.toBeNull();
    expect(res?.gross).toBe(0);
    expect(res?.withholding).toBe(0);
    expect(res?.net).toBe(0);
    expect(res?.lines).toHaveLength(1);
    expect(res?.lines[0]).toEqual({ category: "정수기", units: 0, amount: 0 });
  });

  it("calculates 10 units with single rate correctly (10건)", () => {
    const res = computePayout([{ category: "정수기", units: 10 }], { perUnitKrw: 50000 });
    expect(res).not.toBeNull();
    expect(res?.gross).toBe(500000);
    // 500000 * 0.03 = 15000, 500000 * 0.003 = 1500 -> withholding: 16500
    expect(res?.withholding).toBe(16500);
    expect(res?.net).toBe(483500);
    expect(res?.lines[0].amount).toBe(500000);
  });

  it("calculates mixed categories with byCategory overrides (카테고리 혼합)", () => {
    const res = computePayout(
      [
        { category: "정수기", units: 2 },
        { category: "공기청정기", units: 3 },
        { category: "비데", units: 1 },
      ],
      {
        perUnitKrw: 40000,
        byCategory: {
          정수기: 60000,
          공기청정기: 50000,
        },
      }
    );
    expect(res).not.toBeNull();
    // 정수기: 2 * 60000 = 120,000
    // 공기청정기: 3 * 50000 = 150,000
    // 비데: 1 * 40000 (default) = 40,000
    // Gross = 310,000
    expect(res?.gross).toBe(310000);
    // 310000 * 0.03 = 9300, 310000 * 0.003 = 930 -> 10230
    expect(res?.withholding).toBe(10230);
    expect(res?.net).toBe(299770);
    expect(res?.lines).toEqual([
      { category: "정수기", units: 2, amount: 120000 },
      { category: "공기청정기", units: 3, amount: 150000 },
      { category: "비데", units: 1, amount: 40000 },
    ]);
  });

  it("verifies 1-won floor truncation on 3.3% withholding (반올림 및 절사)", () => {
    // 7 units * 50,000 = 350,000
    const res7 = computePayout([{ category: "정수기", units: 7 }], { perUnitKrw: 50000 });
    expect(res7?.gross).toBe(350000);
    expect(res7?.withholding).toBe(11550);
    expect(res7?.net).toBe(338450);

    // Non-round unit price test: 3 units * 33333 = 99999
    // incomeTax = floor(99999 * 0.03) = 2999
    // localIncomeTax = floor(99999 * 0.003) = 299
    // withholding = 2999 + 299 = 3298
    // net = 99999 - 3298 = 96701
    const resOdd = computePayout([{ category: "정수기", units: 3 }], { perUnitKrw: 33333 });
    expect(resOdd?.gross).toBe(99999);
    expect(resOdd?.withholding).toBe(3298);
    expect(resOdd?.net).toBe(96701);
  });
});
