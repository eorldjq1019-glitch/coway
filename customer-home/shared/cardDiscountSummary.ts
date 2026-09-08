import type { AffiliateCardRule } from "./pricing.js";

export interface CardDiscountPeak {
  discount: number;
  minSpend: number;
}

/** 모든 제휴카드 구간 중 할인액이 가장 큰 것. 값이 없으면 null. */
export function maxCardDiscount(
  cards: AffiliateCardRule[] | undefined | null
): CardDiscountPeak | null {
  if (!cards || !Array.isArray(cards) || cards.length === 0) {
    return null;
  }

  let best: CardDiscountPeak | null = null;

  for (const card of cards) {
    if (!card.tiers || !Array.isArray(card.tiers)) continue;
    for (const tier of card.tiers) {
      if (typeof tier.discount !== "number" || tier.discount <= 0) continue;
      if (typeof tier.minSpend !== "number" || tier.minSpend < 0) continue;

      if (!best) {
        best = { discount: tier.discount, minSpend: tier.minSpend };
        continue;
      }

      if (tier.discount > best.discount) {
        best = { discount: tier.discount, minSpend: tier.minSpend };
      } else if (tier.discount === best.discount) {
        // 할인액이 같으면 minSpend 가 낮은 쪽을 고른다(고객에게 유리한 조건).
        if (tier.minSpend < best.minSpend) {
          best = { discount: tier.discount, minSpend: tier.minSpend };
        }
      }
    }
  }

  return best;
}
