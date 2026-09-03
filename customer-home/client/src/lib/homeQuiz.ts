export interface HomeQuizAnswers {
  familyCount: number;
  hasBaby: boolean;
  hasPet: boolean;
  housingSize: "studio" | "twoRoom" | "family";
  concerns: ("water" | "air" | "sleep" | "kitchen")[];
}

export interface QuizRuleItem {
  id: string;
  category: string;
  productId: string;
  reason: string;
  matches: (a: HomeQuizAnswers) => boolean;
}

export interface QuizResult {
  housingId: "studio" | "twoRoom" | "family";
  recommendedProductIds: string[];
  reasons: string[];
}

// 기본 추천 규칙 표 (systemConfigs.quizRules 기본값)
export const DEFAULT_QUIZ_RULES: QuizRuleItem[] = [
  {
    id: "pet_rule",
    category: "air",
    productId: "p-noble-air",
    reason: "반려동물 털과 냄새를 강력 흡입하는 펫 케어 청정기",
    matches: (a) => a.hasPet || a.concerns.includes("air"),
  },
  {
    id: "baby_rule",
    category: "water",
    productId: "p-icon",
    reason: "아이 분유 및 온수 안심 살균 맞춤 정수기",
    matches: (a) => a.hasBaby || a.concerns.includes("water"),
  },
  {
    id: "sleep_rule",
    category: "mattress",
    productId: "p-berinex-mattress",
    reason: "수면 질 개선 및 체형 맞춤형 스마트 매트리스",
    matches: (a) => a.concerns.includes("sleep") || a.familyCount >= 3,
  },
  {
    id: "kitchen_rule",
    category: "water",
    productId: "p-icon",
    reason: "조리수 활용 및 주방 공간 효율 극대화",
    matches: (a) => a.concerns.includes("kitchen"),
  },
];

export function evaluateHomeQuiz(
  answers: HomeQuizAnswers,
  customQuizRules?: QuizRuleItem[]
): QuizResult {
  // 규칙 표 적용 (customQuizRules 없으면 기본 규칙 표 사용)
  const quizRules = customQuizRules && customQuizRules.length > 0 ? customQuizRules : DEFAULT_QUIZ_RULES;

  const productSet = new Set<string>();
  const reasons: string[] = [];

  for (const rule of quizRules) {
    if (rule.matches(answers)) {
      if (!productSet.has(rule.productId)) {
        productSet.add(rule.productId);
        reasons.push(rule.reason);
      }
    }
  }

  // 매칭되는 규칙이 전혀 없을 때의 기본 추천
  if (productSet.size === 0) {
    productSet.add("p-icon");
    reasons.push("코웨이 1위 베스트셀러 기본 추천 정수기");
  }

  return {
    housingId: answers.housingSize || "studio",
    recommendedProductIds: Array.from(productSet),
    reasons,
  };
}
