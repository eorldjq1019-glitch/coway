import { computeRentalQuote } from "@shared/rentalQuote";
import type { GlobalPricingRules, PriceTable, Promotion } from "@shared/pricing";
import { termToYears, type RentalTerm } from "@/lib/rentalTerm";

/**
 * 장바구니 합계에 필요한 필드만 받는다.
 * components/home/types.ts 의 Product 타입에는 priceTable/promotions 선언이 없지만
 * useHomeProducts.mapToHomeProduct 가 실제로 실어 보내므로 선택 필드로 받는다.
 */
export interface CartQuoteProduct {
  monthlyFee?: number;
  rentalPlans?: Record<string, number>;
  priceTable?: PriceTable | null;
  promotions?: Promotion[] | null;
}

export interface CartTotals {
  /** 할인 전 월 합계. 약정 기간에 따라 달라진다. */
  rawMonthly: number;
  /** 결합 할인 월 합계 */
  bundleDiscount: number;
  /** 결합 할인까지 반영한 월 합계 (제휴카드 할인은 미포함) */
  monthly: number;
  /** false = 가격표가 없어 추정치로 계산됨. 화면에 "예상" 임을 표기해야 한다. */
  exact: boolean;
}

/**
 * 가격표가 없는 상품용 폴백 결합할인율.
 * 서버 가격 규칙이 아니라 추정값이므로 이 경로를 타면 exact=false 가 된다.
 */
export function fallbackBundleRate(count: number): number {
  if (count >= 4) return 0.15;
  if (count === 3) return 0.1;
  if (count === 2) return 0.05;
  return 0;
}

/**
 * 선택 상품별로 computeRentalQuote 를 돌려 장바구니 월 합계를 만든다.
 * 화면 표시와 견적서가 전부 이 함수를 쓴다. p.price 문자열 파싱 금지.
 */
export function computeCartTotals(
  products: CartQuoteProduct[],
  term: RentalTerm,
  rules?: GlobalPricingRules | null
): CartTotals {
  const bundleCount = products.length;
  let rawMonthly = 0;
  let bundleDiscount = 0;
  let exact = bundleCount > 0;

  for (const p of products) {
    const quote = computeRentalQuote({
      priceTable: p.priceTable,
      promotions: p.promotions,
      rules,
      term,
      careType: "self",
      bundleCount,
      simultaneous: bundleCount >= 2,
    });

    if (quote) {
      rawMonthly += quote.monthlyFee;
      bundleDiscount += quote.bundleDiscount;
    } else {
      // 가격표가 없는 상품 → 약정별 rentalPlans, 그것도 없으면 대표 월액
      exact = false;
      rawMonthly += p.rentalPlans?.[`${termToYears(term)}년`] ?? p.monthlyFee ?? 0;
    }
  }

  // 하나라도 추정이면 결합할인도 서버 규칙을 못 쓴다 → 전체를 폴백률로 통일
  if (!exact) bundleDiscount = Math.floor(rawMonthly * fallbackBundleRate(bundleCount));

  return {
    rawMonthly,
    bundleDiscount,
    monthly: Math.max(0, rawMonthly - bundleDiscount),
    exact,
  };
}
