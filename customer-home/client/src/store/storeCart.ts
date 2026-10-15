import { TermMonths, CareType, PriceTable, Promotion, GlobalPricingRules } from "@shared/pricing";
import { computeRentalQuote } from "@shared/rentalQuote";

export const CART_STORAGE_KEY = "store_cart_v1";
export const CART_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000; // 7일

export interface StoreCartLine {
  productId: string;
  variantId?: string;
  term: TermMonths;
  careType: CareType;
  addedAt: number;
  typeIndex?: number;
  typeLabel?: string;
}

export type StoreCartLineInput = Omit<StoreCartLine, "addedAt">;

function isSameLine(a: StoreCartLineInput, b: StoreCartLineInput): boolean {
  return (
    a.productId === b.productId &&
    (a.variantId || undefined) === (b.variantId || undefined) &&
    a.term === b.term &&
    a.careType === b.careType &&
    (a.typeIndex ?? null) === (b.typeIndex ?? null)
  );
}

export function linePriceTable(
  line: { typeIndex?: number | null },
  prod?: { priceTable?: PriceTable | null; typeOptions?: Array<{ priceTable?: PriceTable | null }> | null } | null
): PriceTable | null {
  if (
    typeof line.typeIndex === "number" &&
    Number.isInteger(line.typeIndex) &&
    line.typeIndex >= 0 &&
    prod?.typeOptions?.[line.typeIndex]?.priceTable
  ) {
    return prod.typeOptions[line.typeIndex].priceTable ?? null;
  }
  return prod?.priceTable ?? null;
}

export function getCartLines(): StoreCartLine[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const now = Date.now();
    const rawLines = parsed.filter(
      (line): line is StoreCartLine =>
        Boolean(line) &&
        typeof line.productId === "string" &&
        typeof line.term === "number" &&
        typeof line.careType === "string" &&
        typeof line.addedAt === "number" &&
        now - line.addedAt <= CART_EXPIRY_MS
    );

    const validLines: StoreCartLine[] = rawLines.map((line) => {
      const validIdx = typeof line.typeIndex === "number" && Number.isInteger(line.typeIndex) && line.typeIndex >= 0;
      const validLbl = typeof line.typeLabel === "string" && line.typeLabel.length <= 40;
      const cleaned: StoreCartLine = { ...line };
      if (validIdx) cleaned.typeIndex = line.typeIndex;
      else delete cleaned.typeIndex;
      if (validLbl) cleaned.typeLabel = line.typeLabel;
      else delete cleaned.typeLabel;
      return cleaned;
    });

    if (validLines.length !== parsed.length) {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(validLines));
    }
    return validLines;
  } catch {
    return [];
  }
}

export function addLine(line: StoreCartLineInput): { added: boolean } {
  if (typeof window === "undefined" || !window.localStorage) return { added: false };
  const current = getCartLines();
  if (current.some((c) => isSameLine(c, line))) return { added: false };

  const newLine: StoreCartLine = { ...line, addedAt: Date.now() };
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify([...current, newLine]));
    return { added: true };
  } catch {
    return { added: false };
  }
}

export function removeLine(target: number | StoreCartLineInput): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  const current = getCartLines();
  const next = typeof target === "number"
    ? current.filter((_, idx) => idx !== target)
    : current.filter((c) => !isSameLine(c, target));
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
  } catch {}
}

export function clearCart(): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.removeItem(CART_STORAGE_KEY);
  } catch {}
}

export interface ComputedStoreCartLine extends StoreCartLine {
  monthly: number | null;
}

export interface ComputedStoreCart {
  lines: ComputedStoreCartLine[];
  knownTotal: number;
  unknownCount: number;
}

export type StoreCartProduct = {
  priceTable?: PriceTable | null;
  promotions?: Promotion[] | null;
  typeOptions?: Array<{ priceTable?: PriceTable | null }> | null;
};

/**
 * 장바구니 가격 일괄 계산 (결합할인 bundleCount 반영)
 */
export function computeStoreCart(
  lines: StoreCartLine[],
  productsById: Record<string, StoreCartProduct>,
  rules?: GlobalPricingRules | null
): ComputedStoreCart {
  let calculableCount = 0;
  for (const line of lines) {
    const pt = linePriceTable(line, productsById[line.productId]);
    if (pt) {
      const q = computeRentalQuote({
        priceTable: pt,
        promotions: productsById[line.productId]?.promotions,
        rules: rules || null,
        term: line.term,
        careType: line.careType,
        bundleCount: 1,
      });
      if (q && Number.isFinite(q.monthlyAfterCard) && q.monthlyAfterCard > 0) calculableCount++;
    }
  }

  let knownTotal = 0;
  let unknownCount = 0;
  const computedLines: ComputedStoreCartLine[] = [];

  for (const line of lines) {
    const prod = productsById[line.productId];
    const pt = linePriceTable(line, prod);
    let monthly: number | null = null;
    if (pt) {
      const quote = computeRentalQuote({
        priceTable: pt,
        promotions: prod?.promotions,
        rules: rules || null,
        term: line.term,
        careType: line.careType,
        bundleCount: calculableCount,
      });
      if (quote && Number.isFinite(quote.monthlyAfterCard) && quote.monthlyAfterCard > 0) {
        monthly = quote.monthlyAfterCard;
      }
    }

    if (monthly !== null) knownTotal += monthly;
    else unknownCount++;

    computedLines.push({ ...line, monthly });
  }

  return { lines: computedLines, knownTotal: Math.round(knownTotal), unknownCount };
}
