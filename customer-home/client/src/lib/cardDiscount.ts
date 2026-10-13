export interface CardDiscountOptions {
  cardIssuer?: string;
  minSpend?: number;
  preferMax?: boolean;
}

export function getCardDiscount(
  pricingRules?: {
    cards?: Array<{
      issuer?: string;
      tiers?: Array<{ minSpend?: number; discount?: number }>;
    }>;
  } | null,
  opts?: CardDiscountOptions
): number {
  if (!pricingRules?.cards || !Array.isArray(pricingRules.cards) || pricingRules.cards.length === 0) {
    return 0;
  }

  let cards = pricingRules.cards;
  if (opts?.cardIssuer) {
    const targetIssuer = opts.cardIssuer.trim().toLowerCase();
    cards = cards.filter((c) => (c.issuer || "").trim().toLowerCase().includes(targetIssuer));
  }

  const discounts: number[] = [];
  for (const card of cards) {
    if (!card.tiers || !Array.isArray(card.tiers)) continue;
    for (const tier of card.tiers) {
      if (typeof tier.discount !== "number" || tier.discount <= 0) continue;
      if (opts?.minSpend !== undefined) {
        if (typeof tier.minSpend === "number" && tier.minSpend <= opts.minSpend) {
          discounts.push(tier.discount);
        }
      } else {
        discounts.push(tier.discount);
      }
    }
  }

  if (discounts.length === 0) {
    return 0;
  }

 return Math.max(...discounts);
}

export function minEntryCardDiscount(
  cards: Array<{ tiers: Array<{ minSpend: number; discount: number }> }> | undefined,
): number | null {
  if (!cards) return null;
  const entries: number[] = [];
  for (const card of cards) {
    if (card.tiers.length === 0) continue;
    const first = card.tiers.reduce((a, b) => (b.minSpend < a.minSpend ? b : a));
    entries.push(first.discount);
  }
  return entries.length === 0 ? null : Math.min(...entries);
}

export const CARD_PRICE_LABEL = (price: string) => `제휴카드 기본 구간 할인 시 ${price}원`;
