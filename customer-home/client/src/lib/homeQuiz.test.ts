import { describe, expect, it } from "vitest";
import { evaluateHomeQuiz, HomeQuizAnswers, QuizRuleItem } from "./homeQuiz";

describe("M21: 30초 우리 집 진단 로직 검증 (homeQuiz.test.ts)", () => {
  it("1. 규칙 표 적용: 반려동물이 있는 경우 공기청정기가 추천된다", () => {
    const answers: HomeQuizAnswers = {
      familyCount: 2,
      hasBaby: false,
      hasPet: true,
      housingSize: "twoRoom",
      concerns: [],
    };

    const result = evaluateHomeQuiz(answers);
    expect(result.housingId).toBe("twoRoom");
    expect(result.recommendedProductIds).toContain("p-noble-air");
    expect(result.reasons.some((r) => r.includes("반려동물"))).toBe(true);
  });

  it("2. 복수 고민 합산: 물 + 수면 고민 선택 시 정수기와 매트리스가 모두 추천된다", () => {
    const answers: HomeQuizAnswers = {
      familyCount: 3,
      hasBaby: false,
      hasPet: false,
      housingSize: "family",
      concerns: ["water", "sleep"],
    };

    const result = evaluateHomeQuiz(answers);
    expect(result.housingId).toBe("family");
    expect(result.recommendedProductIds).toContain("p-icon");
    expect(result.recommendedProductIds).toContain("p-berinex-mattress");
    expect(result.recommendedProductIds.length).toBeGreaterThanOrEqual(2);
  });

  it("3. 규칙 없을 때 기본: 매칭되는 고민이 전혀 없어도 기본 베스트셀러 정수기가 추천된다", () => {
    const answers: HomeQuizAnswers = {
      familyCount: 1,
      hasBaby: false,
      hasPet: false,
      housingSize: "studio",
      concerns: [],
    };

    // 빈 커스텀 규칙 전달
    const emptyRules: QuizRuleItem[] = [];
    const result = evaluateHomeQuiz(answers, emptyRules);

    expect(result.housingId).toBe("studio");
    expect(result.recommendedProductIds).toEqual(["p-icon"]);
    expect(result.reasons[0]).toContain("기본 추천 정수기");
  });
});
