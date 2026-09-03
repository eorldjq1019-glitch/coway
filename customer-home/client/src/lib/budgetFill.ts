import { computeRentalQuote } from "../../../shared/rentalQuote";
import type { Channel } from "../../../shared/pricing";

export interface BudgetProductCandidate {
  id: string;
  name: string;
  category?: string;
  monthlyFee?: number;
  priceTable?: any;
  image?: string;
  [key: string]: any;
}

export interface BudgetFillOptions {
  budget: number;
  applyCardDiscount?: boolean;
  cardDiscountAmount?: number;
  channel?: Channel;
  recommendedProductIds?: string[];
  candidateProducts: BudgetProductCandidate[];
}

export interface BudgetFillResult {
  selectedProducts: BudgetProductCandidate[];
  baseTotal: number;
  discountedTotal: number;
  effectiveMonthly: number;
  discountRate: number;
  savedAmount: number;
  savingMessage: string;
}

const CATEGORY_PRIORITY: Record<string, number> = {
  정수기: 1,
  "water-purifier": 1,
  공기청정기: 2,
  "air-purifier": 2,
  비데: 3,
  bidet: 3,
  매트리스: 4,
  mattress: 4,
  안마의자: 5,
  "massage-chair": 5,
};

/**
 * 월 예산(1만~30만, 5천원 단위)과 제휴카드 할인 여부에 따라
 * 현재 주거 공간에 최적인 제품 조합을 순수 함수로 채워 반환
 */
export function fillProductsByBudget(options: BudgetFillOptions): BudgetFillResult {
  const {
    budget,
    applyCardDiscount = false,
    cardDiscountAmount = 13000,
    channel = "general",
    recommendedProductIds = [],
    candidateProducts,
  } = options;

  if (!candidateProducts || candidateProducts.length === 0 || budget <= 0) {
    return {
      selectedProducts: [],
      baseTotal: 0,
      discountedTotal: 0,
      effectiveMonthly: 0,
      discountRate: 0,
      savedAmount: 0,
      savingMessage: "",
    };
  }

  // 1. 후보군 정렬: 퀴즈 맞춤 추천 우선 -> 카테고리 기본 우선순위 -> 기본 렌탈료 오름차순
  const sorted = [...candidateProducts].sort((a, b) => {
    const aRecIdx = recommendedProductIds.indexOf(a.id);
    const bRecIdx = recommendedProductIds.indexOf(b.id);
    if (aRecIdx !== -1 && bRecIdx !== -1) return aRecIdx - bRecIdx;
    if (aRecIdx !== -1) return -1;
    if (bRecIdx !== -1) return 1;

    const aCatPri = CATEGORY_PRIORITY[a.category || ""] ?? 99;
    const bCatPri = CATEGORY_PRIORITY[b.category || ""] ?? 99;
    if (aCatPri !== bCatPri) return aCatPri - bCatPri;

    return (a.monthlyFee || 0) - (b.monthlyFee || 0);
  });

  // 2. 단일 제품별 기준 렌탈료 계산 (기본 60개월 5년 약정, 셀프관리)
  const productFees = sorted.map((p) => {
    const q = computeRentalQuote({
      priceTable: p.priceTable,
      term: 60,
      careType: "self",
      channel,
    });
    const fee = q?.monthlyFee ?? p.monthlyFee ?? 0;
    return { product: p, fee };
  });

  const selected: BudgetProductCandidate[] = [];
  let currentBaseSum = 0;

  for (const item of productFees) {
    if (item.fee <= 0) continue;

    // 잠정적으로 제품 추가 시 결합 할인율 계산
    const testCount = selected.length + 1;
    let testDiscountRate = 0;
    if (testCount === 2) testDiscountRate = 0.05; // 2대: 5%
    else if (testCount >= 3) testDiscountRate = 0.1; // 3대 이상: 10%

    const testBaseSum = currentBaseSum + item.fee;
    const testDiscountedSum = Math.round(testBaseSum * (1 - testDiscountRate));
    const testEffectiveMonthly = Math.max(
      0,
      testDiscountedSum - (applyCardDiscount ? cardDiscountAmount : 0)
    );

    // 예산 범위 초과 여부 검사
    if (testEffectiveMonthly <= budget) {
      selected.push(item.product);
      currentBaseSum = testBaseSum;
    }
  }

  const count = selected.length;
  let discountRate = 0;
  let savingMessage = "";
  if (count === 2) {
    discountRate = 0.05;
    savingMessage = "2대라 5% 절약";
  } else if (count >= 3) {
    discountRate = 0.1;
    savingMessage = "3대 이상 10% 절약";
  }

  const discountedTotal = Math.round(currentBaseSum * (1 - discountRate));
  const effectiveMonthly = Math.max(
    0,
    discountedTotal - (applyCardDiscount ? cardDiscountAmount : 0)
  );
  const savedAmount = currentBaseSum - discountedTotal;

  return {
    selectedProducts: selected,
    baseTotal: currentBaseSum,
    discountedTotal,
    effectiveMonthly,
    discountRate,
    savedAmount,
    savingMessage,
  };
}
