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
}

export type StoreCartLineInput = Omit<StoreCartLine, "addedAt">;

function isSameLine(a: StoreCartLineInput, b: StoreCartLineInput): boolean {
  return (
    a.productId === b.productId &&
    (a.variantId || undefined) === (b.variantId || undefined) &&
    a.term === b.term &&
    a.careType === b.careType
  );
}

/**
 * 장바구니 항목 조회 (7일 만료된 항목 자동 정리)
 */
export function getCartLines(): StoreCartLine[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const now = Date.now();
    const validLines = parsed.filter(
      (line): line is StoreCartLine =>
        line &&
        typeof line.productId === "string" &&
        typeof line.term === "number" &&
        typeof line.careType === "string" &&
        typeof line.addedAt === "number" &&
        now - line.addedAt <= CART_EXPIRY_MS
    );

    if (validLines.length !== parsed.length) {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(validLines));
    }
    return validLines;
  } catch {
    return [];
  }
}

/**
 * 장바구니에 항목 추가 (동일 조건 중복 시 미추가)
 */
export function addLine(line: StoreCartLineInput): { added: boolean } {
  if (typeof window === "undefined" || !window.localStorage) return { added: false };
  const current = getCartLines();
  const exists = current.some((c) => isSameLine(c, line));
  if (exists) {
    return { added: false };
  }

  const newLine: StoreCartLine = {
    ...line,
    addedAt: Date.now(),
  };
  const next = [...current, newLine];
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
    return { added: true };
  } catch {
    return { added: false };
  }
}

/**
 * 장바구니 항목 제거
 */
export function removeLine(
  target: number | StoreCartLineInput
): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  const current = getCartLines();
  let next: StoreCartLine[];
  if (typeof target === "number") {
    next = current.filter((_, idx) => idx !== target);
  } else {
    next = current.filter((c) => !isSameLine(c, target));
  }
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
  } catch {}
}

/**
 * 장바구니 비우기
 */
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

/**
 * 장바구니 가격 일괄 계산 (결합할인 bundleCount 반영)
 */
export function computeStoreCart(
  lines: StoreCartLine[],
  productsById: Record<string, { priceTable?: PriceTable | null; promotions?: Promotion[] | null }>,
  rules?: GlobalPricingRules | null
): ComputedStoreCart {
  // 1단계: 계산 가능한 줄 개수(bundleCount) 파악
  let calculableCount = 0;
  for (const line of lines) {
    const prod = productsById[line.productId];
    if (prod?.priceTable) {
      const q = computeRentalQuote({
        priceTable: prod.priceTable,
        promotions: prod.promotions,
        rules: rules || null,
        term: line.term,
        careType: line.careType,
        bundleCount: 1,
      });
      if (q && Number.isFinite(q.monthlyAfterCard) && q.monthlyAfterCard > 0) {
        calculableCount++;
      }
    }
  }

  // 2단계: bundleCount를 적용하여 각 줄 월 렌탈료 및 합계 산출
  let knownTotal = 0;
  let unknownCount = 0;
  const computedLines: ComputedStoreCartLine[] = [];

  for (const line of lines) {
    const prod = productsById[line.productId];
    let monthly: number | null = null;
    if (prod?.priceTable) {
      const quote = computeRentalQuote({
        priceTable: prod.priceTable,
        promotions: prod.promotions,
        rules: rules || null,
        term: line.term,
        careType: line.careType,
        bundleCount: calculableCount,
      });
      if (quote && Number.isFinite(quote.monthlyAfterCard) && quote.monthlyAfterCard > 0) {
        monthly = quote.monthlyAfterCard;
      }
    }

    if (monthly !== null) {
      knownTotal += monthly;
    } else {
      unknownCount++;
    }

    computedLines.push({
      ...line,
      monthly,
    });
  }

  return {
    lines: computedLines,
    knownTotal: Math.round(knownTotal),
    unknownCount,
  };
}
