import type { AffiliateCardRule } from "../../../shared/pricing";

export interface CardCompareRow {
  issuer: string;
  annualFee: number;
  minSpend: number;
  discount: number;
  netMonthlyFee: number;
  annualNetBenefit: number;
}

export function computeCardCompare(
  baseMonthlyFee: number,
  cards: AffiliateCardRule[],
  spendTier: number = 300000
): CardCompareRow[] {
  if (!cards || !Array.isArray(cards)) return [];

  return cards
    .map((card) => {
      // 해당 실적 구간에 맞는 최고 할인 티어 탐색
      const matchingTier = (card.tiers || [])
        .filter((t: any) => t.minSpend <= spendTier)
        .sort((a: any, b: any) => b.minSpend - a.minSpend)[0];

      const discount = matchingTier?.discount ?? 0;
      const netMonthlyFee = Math.max(0, baseMonthlyFee - discount);
      const annualNetBenefit = discount * 12 - card.annualFee;

      return {
        issuer: card.issuer,
        annualFee: card.annualFee,
        minSpend: matchingTier?.minSpend ?? spendTier,
        discount,
        netMonthlyFee,
        annualNetBenefit,
      };
    })
    .sort((a, b) => b.discount - a.discount || a.annualFee - b.annualFee);
}
