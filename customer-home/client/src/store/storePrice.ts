import {
  Channel,
  TermMonths,
  TermMonthsSchema,
  CareType,
  PriceTable,
  Promotion,
  GlobalPricingRules,
} from "@shared/pricing";
import { computeRentalQuote, RentalQuoteResult } from "@shared/rentalQuote";

/**
 * 최저 월 렌탈료 계산 (0원 또는 유효하지 않은 가격은 null)
 */
export function storeMinMonthly(
  priceTable?: PriceTable | null,
  channel: Channel = "general"
): number | null {
  if (!priceTable?.cells) return null;
  const cells = priceTable.cells;
  let minFee = Infinity;

  const combinations = new Set<string>();
  for (const key of Object.keys(cells)) {
    const parts = key.split(":");
    if (parts.length === 3) combinations.add(`${parts[1]}:${parts[2]}`);
  }

  combinations.forEach((combo) => {
    let cell = cells[`${channel}:${combo}`];
    if (!cell && channel === "special") {
      cell = cells[`general:${combo}`];
    }
    if (cell && typeof cell.monthlyFee === "number" && Number.isFinite(cell.monthlyFee) && cell.monthlyFee > 0) {
      if (cell.monthlyFee < minFee) minFee = cell.monthlyFee;
    }
  });

  return minFee === Infinity ? null : minFee;
}

/**
 * 제품 및 약정 조건에 따른 렌탈 견적 계산
 */
export function quoteFor(
  product: { priceTable?: PriceTable | null; promotions?: Promotion[] | null },
  rules: GlobalPricingRules | null | undefined,
  options: { term: TermMonths; careType: CareType; cardIssuer?: string; cardTier?: number }
): RentalQuoteResult | null {
  if (!product.priceTable) return null;
  return computeRentalQuote({
    priceTable: product.priceTable,
    promotions: product.promotions,
    rules: rules || null,
    term: options.term,
    careType: options.careType,
    cardIssuer: options.cardIssuer,
    cardTier: options.cardTier,
  });
}

/**
 * 유효한 약정 개월 수 목록 (오름차순 정렬)
 */
export function availableTerms(priceTable?: PriceTable | null): TermMonths[] {
  if (!priceTable?.cells) return [];
  const termsSet = new Set<number>();
  for (const key of Object.keys(priceTable.cells)) {
    const cell = priceTable.cells[key];
    if (cell && typeof cell.monthlyFee === "number" && cell.monthlyFee > 0) {
      const parts = key.split(":");
      if (parts.length === 3) {
        const termNum = Number(parts[1]);
        if (TermMonthsSchema.safeParse(termNum).success) termsSet.add(termNum);
      }
    }
  }
  return Array.from(termsSet).sort((a, b) => a - b) as TermMonths[];
}

/**
 * 유효한 관리 방식 목록 (방문 우선 정렬)
 */
export function availableCareTypes(priceTable?: PriceTable | null, term?: TermMonths): CareType[] {
  if (!priceTable?.cells) return [];
  const careSet = new Set<CareType>();
  for (const key of Object.keys(priceTable.cells)) {
    const cell = priceTable.cells[key];
    if (cell && typeof cell.monthlyFee === "number" && cell.monthlyFee > 0) {
      const parts = key.split(":");
      if (parts.length === 3) {
        const t = Number(parts[1]);
        const c = parts[2] as CareType;
        if (!term || t === term) {
          if (c === "visit" || c === "self") careSet.add(c);
        }
      }
    }
  }
  const result: CareType[] = [];
  if (careSet.has("visit")) result.push("visit");
  if (careSet.has("self")) result.push("self");
  return result;
}

/**
 * 제휴카드 적용 최저가 (최장 약정 + 방문 우선/자가, 만료 카드 제외)
 */
export function storeCardBest(
  product: { priceTable?: PriceTable | null; promotions?: Promotion[] | null },
  rules: GlobalPricingRules | null | undefined,
  now?: Date | string
): { issuer: string; minSpend: number; term: TermMonths; careType: CareType; monthlyAfterCard: number } | null {
  if (!product.priceTable || !rules?.cards || rules.cards.length === 0) return null;
  const terms = availableTerms(product.priceTable);
  if (terms.length === 0) return null;
  const maxTerm = terms[terms.length - 1];

  const careTypes = availableCareTypes(product.priceTable, maxTerm);
  if (careTypes.length === 0) return null;
  const careType: CareType = careTypes.includes("visit") ? "visit" : "self";

  const targetDate = now ? new Date(now) : new Date();
  const validCards = rules.cards.filter((card) => !card.validUntil || new Date(card.validUntil) >= targetDate);
  if (validCards.length === 0) return null;

  let best: { issuer: string; minSpend: number; term: TermMonths; careType: CareType; monthlyAfterCard: number } | null = null;

  for (const card of validCards) {
    for (const tier of card.tiers) {
      const quote = computeRentalQuote({
        priceTable: product.priceTable,
        promotions: product.promotions,
        rules,
        term: maxTerm,
        careType,
        cardIssuer: card.issuer,
        cardTier: tier.minSpend,
        signedAt: now,
      });
      if (quote && Number.isFinite(quote.monthlyAfterCard)) {
        if (!best || quote.monthlyAfterCard < best.monthlyAfterCard) {
          best = { issuer: card.issuer, minSpend: tier.minSpend, term: maxTerm, careType, monthlyAfterCard: quote.monthlyAfterCard };
        }
      }
    }
  }
  return best;
}

/**
 * 프로모션 배지 목록 생성 (기간, 약정, 채널 일치 시 고정 문구 반환)
 */
export function promotionBadges(
  promotions?: Promotion[] | null,
  options?: { now?: Date | string; term: TermMonths; channel?: Channel }
): { id: string; label: string; text: string }[] {
  if (!promotions || promotions.length === 0 || !options) return [];
  const targetDate = options.now ? new Date(options.now) : new Date();
  const channel = options.channel || "general";

  const matched = promotions.filter((p) => {
    if (!p.terms.includes(options.term)) return false;
    if (!p.channels.includes(channel)) return false;
    return targetDate >= new Date(p.from) && targetDate <= new Date(p.to);
  });

  return matched.map((p) => {
    let text = p.label;
    if (p.kind === "halfPriceMonths") text = `${p.months ?? 0}개월 반값`;
    else if (p.kind === "flatDiscountMonths") text = `${p.months ?? 0}개월 할인`;
    else if (p.kind === "registrationWaived") text = "등록비 면제";
    else if (p.kind === "installWaived") text = "설치비 면제";
    else if (p.kind === "firstPurchaseDiscount") text = "신규 렌탈 할인";
    else if (p.kind === "bundleDiscount") text = "패키지 결합 할인";
    return { id: p.id, label: p.label, text };
  });
}

export function formatFee(value: number | null | undefined): string | null {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return value.toLocaleString("ko-KR");
  }
  return null;
}

