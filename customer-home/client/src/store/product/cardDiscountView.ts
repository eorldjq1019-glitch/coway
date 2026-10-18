export interface CardDiscountTier {
  minSpend: number;
  discount: number;
}

export interface CardDiscountRow {
  issuer: string;
  maxDiscount: number;
  tiers: CardDiscountTier[];
}

export interface CardDiscountView {
  cardCount: number;
  maxDiscount: number;
  rows: CardDiscountRow[];
}

export function formatSpendWan(spend: number): string {
  if (!spend || spend <= 0) return "0원↑";
  if (spend >= 10000) {
    const wan = spend / 10000;
    return Number.isInteger(wan) ? `${wan}만↑` : `${wan.toFixed(1)}만↑`;
  }
  return `${spend.toLocaleString()}원↑`;
}

export function formatDiscountWon(discount: number): string {
  if (!discount || discount <= 0) return "0원";
  return `${discount.toLocaleString()}원`;
}

export function getMaxTierCount(
  rows: CardDiscountRow[] | CardDiscountView | any[] | null | undefined
): number {
  if (!rows) return 0;
  const list = Array.isArray(rows)
    ? rows
    : Array.isArray((rows as CardDiscountView).rows)
      ? (rows as CardDiscountView).rows
      : [];
  return list.reduce((max, r) => {
    const len = Array.isArray(r?.tiers) ? r.tiers.length : 0;
    return Math.max(max, len);
  }, 0);
}

export function buildCardDiscountView(cards: any[] | null | undefined): CardDiscountView {
  if (!Array.isArray(cards) || cards.length === 0) {
    return { cardCount: 0, maxDiscount: 0, rows: [] };
  }

  const rows: CardDiscountRow[] = [];

  for (const c of cards) {
    if (!c || !c.issuer) continue;
    const rawTiers: any[] = Array.isArray(c.tiers) ? c.tiers : [];
    const validTiers: CardDiscountTier[] = rawTiers
      .filter((t) => typeof t?.minSpend === "number" && typeof t?.discount === "number")
      .map((t) => ({ minSpend: t.minSpend, discount: t.discount }));

    validTiers.sort((a, b) => a.minSpend - b.minSpend);

    const cardMax = validTiers.reduce((max, t) => Math.max(max, t.discount), 0);

    rows.push({
      issuer: String(c.issuer),
      maxDiscount: cardMax,
      tiers: validTiers,
    });
  }

  rows.sort((a, b) => {
    if (b.maxDiscount !== a.maxDiscount) {
      return b.maxDiscount - a.maxDiscount;
    }
    return a.issuer.localeCompare(b.issuer, "ko");
  });

  const overallMax = rows.reduce((max, r) => Math.max(max, r.maxDiscount), 0);

  return {
    cardCount: rows.length,
    maxDiscount: overallMax,
    rows,
  };
}
