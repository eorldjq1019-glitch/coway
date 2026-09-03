import { describe, expect, it } from "vitest";
import { fillProductsByBudget, BudgetProductCandidate } from "./budgetFill";

describe("M23: 월 예산 슬라이더 제품 채우기 검증 (budgetFill.test.ts)", () => {
  const mockProducts: BudgetProductCandidate[] = [
    {
      id: "p-purifier",
      name: "아이콘 정수기",
      category: "정수기",
      monthlyFee: 24900,
    },
    {
      id: "p-air",
      name: "노블 공기청정기",
      category: "공기청정기",
      monthlyFee: 18900,
    },
    {
      id: "p-bidet",
      name: "룰루 비데",
      category: "비데",
      monthlyFee: 15900,
    },
    {
      id: "p-mattress",
      name: "비렉스 매트리스",
      category: "매트리스",
      monthlyFee: 32900,
    },
  ];

  it("1. 예산 경계: 예산 범위 내에서 우선순위에 따라 최대 조합을 구성한다", () => {
    // 30,000원 예산: 정수기(24,900원)만 가능 (공기청정기 합산 시 43,800원 > 30,000)
    const res1 = fillProductsByBudget({
      budget: 30000,
      candidateProducts: mockProducts,
    });
    expect(res1.selectedProducts).toHaveLength(1);
    expect(res1.selectedProducts[0].id).toBe("p-purifier");
    expect(res1.discountedTotal).toBe(24900);
    expect(res1.savingMessage).toBe("");

    // 45,000원 예산: 2대 합계 43,800원에서 5% 할인 적용 시 41,610원 <= 45,000 -> 2대 모두 선택
    const res2 = fillProductsByBudget({
      budget: 45000,
      candidateProducts: mockProducts,
    });
    expect(res2.selectedProducts).toHaveLength(2);
    expect(res2.selectedProducts.map((p) => p.id)).toEqual(["p-purifier", "p-air"]);
  });

  it("2. 결합 할인 반영: 2대 선택 시 5%, 3대 이상 선택 시 10% 절약 메시지와 금액이 반영된다", () => {
    // 2대 선택
    const res2 = fillProductsByBudget({
      budget: 45000,
      candidateProducts: mockProducts,
    });
    expect(res2.discountRate).toBe(0.05);
    expect(res2.savingMessage).toBe("2대라 5% 절약");
    expect(res2.savedAmount).toBe(Math.round((24900 + 18900) * 0.05));

    // 60,000원 예산: 정수기(24900) + 공기청정기(18900) + 비데(15900) = 59,700원
    // 10% 결합 할인 시 53,730원 <= 60,000 -> 3대 선택
    const res3 = fillProductsByBudget({
      budget: 60000,
      candidateProducts: mockProducts,
    });
    expect(res3.selectedProducts).toHaveLength(3);
    expect(res3.discountRate).toBe(0.1);
    expect(res3.savingMessage).toBe("3대 이상 10% 절약");
    expect(res3.savedAmount).toBe(Math.round((24900 + 18900 + 15900) * 0.1));
  });

  it("3. 빈 결과: 예산이 부족하거나 후보군이 비어있으면 안전하게 빈 결과를 반환한다", () => {
    // 가장 저렴한 비데(15,900원)보다 예산이 적은 경우
    const resUnderBudget = fillProductsByBudget({
      budget: 10000,
      candidateProducts: mockProducts,
    });
    expect(resUnderBudget.selectedProducts).toHaveLength(0);
    expect(resUnderBudget.baseTotal).toBe(0);
    expect(resUnderBudget.effectiveMonthly).toBe(0);

    // 후보군이 비어 있는 경우
    const resEmptyCandidates = fillProductsByBudget({
      budget: 100000,
      candidateProducts: [],
    });
    expect(resEmptyCandidates.selectedProducts).toHaveLength(0);
  });

  it("4. 제휴카드 할인 적용 토글: 월 체감 청구액이 13,000원 차감되어 더 많은 제품이 담긴다", () => {
    // 기본 예산 35,000원: 카드 미적용 시 1대만 가능 (41,610원 > 35,000)
    const resWithoutCard = fillProductsByBudget({
      budget: 35000,
      applyCardDiscount: false,
      candidateProducts: mockProducts,
    });
    expect(resWithoutCard.selectedProducts).toHaveLength(1);

    // 카드 적용 시 (체감 13,000원 할인): 41,610원 - 13,000원 = 28,610원 <= 35,000 -> 2대 가능!
    const resWithCard = fillProductsByBudget({
      budget: 35000,
      applyCardDiscount: true,
      cardDiscountAmount: 13000,
      candidateProducts: mockProducts,
    });
    expect(resWithCard.selectedProducts).toHaveLength(2);
    expect(resWithCard.effectiveMonthly).toBe(28610);
  });
});
