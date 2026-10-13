import { describe, it, expect } from "vitest";
import { getCardDiscount, minEntryCardDiscount } from "./cardDiscount";

describe("C9: getCardDiscount single source of truth", () => {
  const mockRules = {
    cards: [
      {
        issuer: "신한",
        tiers: [
          { minSpend: 300000, discount: 13000 },
          { minSpend: 700000, discount: 17000 },
          { minSpend: 1500000, discount: 30000 },
        ],
      },
      {
        issuer: "현대",
        tiers: [
          { minSpend: 300000, discount: 15000 },
          { minSpend: 700000, discount: 20000 },
        ],
      },
      {
        issuer: "삼성",
        tiers: [
          { minSpend: 300000, discount: 7000 },
          { minSpend: 700000, discount: 10000 },
        ],
      },
    ],
  };

  it("1. pricingRules가 null/undefined/빈배열이면 하드코딩 없이 0을 반환한다", () => {
    expect(getCardDiscount(null)).toBe(0);
    expect(getCardDiscount(undefined)).toBe(0);
    expect(getCardDiscount({ cards: [] })).toBe(0);
    expect(getCardDiscount({ cards: [{ issuer: "신한", tiers: [] }] })).toBe(0);
  });

  it("2. 옵션 없이 호출 시 모든 카드의 티어 중 최고 할인액을 반환한다", () => {
    expect(getCardDiscount(mockRules)).toBe(30000);
  });

  it("3. 특정 카드사(issuer) 지정 시 해당 카드의 최고 할인액을 반환한다", () => {
    expect(getCardDiscount(mockRules, { cardIssuer: "현대" })).toBe(20000);
    expect(getCardDiscount(mockRules, { cardIssuer: "삼성" })).toBe(10000);
    expect(getCardDiscount(mockRules, { cardIssuer: "미등록카드" })).toBe(0);
  });

  it("4. minSpend 필터링 시 해당 실적 이하 티어 중 최고 할인액을 반환한다", () => {
    expect(getCardDiscount(mockRules, { minSpend: 300000 })).toBe(15000);
    expect(getCardDiscount(mockRules, { cardIssuer: "신한", minSpend: 300000 })).toBe(13000);
    expect(getCardDiscount(mockRules, { minSpend: 100000 })).toBe(0);
  });
});

describe("minEntryCardDiscount", () => {
  it("기본값 3장 → 13000", () => {
    expect(
      minEntryCardDiscount([
        { tiers: [{ minSpend: 300000, discount: 13000 }, { minSpend: 700000, discount: 30000 }] },
        { tiers: [{ minSpend: 300000, discount: 15000 }] },
        { tiers: [{ minSpend: 300000, discount: 13000 }] },
      ]),
    ).toBe(13000);
  });
  it("구간 순서가 뒤섞여도 minSpend 최소 구간 기준", () => {
    expect(
      minEntryCardDiscount([{ tiers: [{ minSpend: 700000, discount: 30000 }, { minSpend: 300000, discount: 15000 }] }]),
    ).toBe(15000);
  });
  it("빈 배열·undefined → null", () => {
    expect(minEntryCardDiscount([])).toBeNull();
    expect(minEntryCardDiscount(undefined)).toBeNull();
  });
});
