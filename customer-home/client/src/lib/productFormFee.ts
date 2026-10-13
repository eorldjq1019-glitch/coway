import { minMonthlyFee } from "@shared/rentalQuote";

type PriceTableLike = { cells?: Record<string, unknown> } | null | undefined;

export function hasPriceCells(pt: PriceTableLike): boolean {
  return Object.keys(pt?.cells ?? {}).length > 0;
}

export function resolveMonthlyFee(pt: PriceTableLike, monthlyFee: number | ""): number {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if (hasPriceCells(pt)) return minMonthlyFee(pt as any);
  return Number(monthlyFee) || 0;
}
