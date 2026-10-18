import { minMonthlyFee } from "@shared/rentalQuote";

type PriceTableLike = {
  cells?: Record<string, unknown>;
  terms?: number[];
  careTypes?: unknown[];
} | null | undefined;

export function hasPriceCells(pt: PriceTableLike): boolean {
  return Object.keys(pt?.cells ?? {}).length > 0;
}

export function resolveMonthlyFee(pt: PriceTableLike, monthlyFee: number | ""): number {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if (hasPriceCells(pt)) return minMonthlyFee(pt as any);
  return Number(monthlyFee) || 0;
}

export function deriveRentalPlans(priceTable: any): Record<string, number> {
  if (!priceTable?.cells || !Array.isArray(priceTable?.terms)) return {};
  const cells = priceTable.cells as Record<string, { monthlyFee?: number } | undefined>;
  const result: Record<string, number> = {};

  for (const term of priceTable.terms) {
    if (typeof term !== "number" || term <= 0 || term % 12 !== 0) continue;
    let minFee = Infinity;
    const prefix = `general:${term}:`;
    for (const [key, cell] of Object.entries(cells)) {
      if (!key.startsWith(prefix)) continue;
      const fee = cell?.monthlyFee;
      if (typeof fee === "number" && Number.isFinite(fee) && fee > 0) {
        if (fee < minFee) minFee = fee;
      }
    }
    if (minFee !== Infinity) {
      result[`${term / 12}년`] = minFee;
      if (Object.keys(result).length >= 12) break;
    }
  }
  return result;
}
