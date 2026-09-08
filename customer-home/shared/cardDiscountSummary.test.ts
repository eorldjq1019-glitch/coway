import { describe, expect, it } from "vitest";
import { maxCardDiscount } from "./cardDiscountSummary.js";
import type { AffiliateCardRule } from "./pricing.js";

describe("shared/cardDiscountSummary: maxCardDiscount", () => {
  it("returns null for empty array or nil input", () => {
    expect(maxCardDiscount([])).toBeNull();
    expect(maxCardDiscount(null)).toBeNull();
    expect(maxCardDiscount(undefined)).toBeNull();
  });

  it("returns null when cards have no valid discount tiers", () => {
    const cardsWithoutTiers: AffiliateCardRule[] = [
      { issuer: "A카드", annualFee: 10000, tiers: [] },
      {
        issuer: "B카드",
        annualFee: 20000,
        tiers: [
          { minSpend: 300000, discount: 0 },
          { minSpend: 500000, discount: -1000 },
        ],
      },
    ];
    expect(maxCardDiscount(cardsWithoutTiers)).toBeNull();
  });

  it("selects the peak discount tier across all cards and tiers", () => {
    const cards: AffiliateCardRule[] = [
      {
        issuer: "신한",
        annualFee: 27000,
        tiers: [
          { minSpend: 300000, discount: 13000 },
          { minSpend: 700000, discount: 17000 },
          { minSpend: 1500000, discount: 30000 },
        ],
      },
      {
        issuer: "현대",
        annualFee: 30000,
        tiers: [
          { minSpend: 300000, discount: 15000 },
          { minSpend: 700000, discount: 20000 },
        ],
      },
    ];
    expect(maxCardDiscount(cards)).toEqual({
      discount: 30000,
      minSpend: 1500000,
    });
  });

  it("chooses lower minSpend when discounts are tied", () => {
    const cards: AffiliateCardRule[] = [
      {
        issuer: "A카드",
        annualFee: 15000,
        tiers: [
          { minSpend: 700000, discount: 20000 },
        ],
      },
      {
        issuer: "B카드",
        annualFee: 20000,
        tiers: [
          { minSpend: 400000, discount: 20000 },
        ],
      },
      {
        issuer: "C카드",
        annualFee: 25000,
        tiers: [
          { minSpend: 1000000, discount: 20000 },
        ],
      },
    ];
    expect(maxCardDiscount(cards)).toEqual({
      discount: 20000,
      minSpend: 400000,
    });
  });
});
