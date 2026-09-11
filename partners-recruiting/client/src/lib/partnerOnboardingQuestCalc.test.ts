import { describe, expect, it } from "vitest";
import {
  calculateOnboardingQuests,
  getQuestStepStatus,
  calculateNextStep,
} from "./partnerOnboardingQuestCalc";

describe("공식대리점 온보딩 퀘스트 실데이터 바인딩 및 진행률 테스트 (P-D/P9)", () => {
  it("빈 데이터 또는 null 입력 시 0% 진행률과 첫 프로필 완성을 추천해야 한다", () => {
    const res = calculateOnboardingQuests(null);
    expect(res.progressPercent).toBe(0);
    expect(res.completedCount).toBe(0);
    expect(res.totalCount).toBe(4);
    expect(res.isAllCompleted).toBe(false);
    expect(res.nextAction).toContain("프로필을 완성");
  });

  it("프로필 완성(hasPhone) 시 25% 진행률과 링크 공유를 추천해야 한다", () => {
    const res = calculateOnboardingQuests({ hasPhone: true });
    expect(res.progressPercent).toBe(25);
    expect(res.completedCount).toBe(1);
    expect(res.quests[0].completed).toBe(true);
    expect(res.quests[1].completed).toBe(false);
    expect(res.nextAction).toContain("추천인 링크를");
  });

  it("링크 공유(shareCount > 0) 시 50% 진행률과 고객 상담 유입을 추천해야 한다", () => {
    const res = calculateOnboardingQuests({ hasPhone: true, shareCount: 3 });
    expect(res.progressPercent).toBe(50);
    expect(res.completedCount).toBe(2);
    expect(res.quests[1].completed).toBe(true);
    expect(res.quests[2].completed).toBe(false);
    expect(res.nextAction).toContain("상담을 신청할 수 있도록");
  });

  it("상담 유입(leadsCount > 0) 시 75% 진행률과 계약 체결을 추천해야 한다", () => {
    const res = calculateOnboardingQuests({
      hasPhone: true,
      shareCount: 5,
      leadsCount: 2,
    });
    expect(res.progressPercent).toBe(75);
    expect(res.completedCount).toBe(3);
    expect(res.quests[2].completed).toBe(true);
    expect(res.quests[3].completed).toBe(false);
    expect(res.nextAction).toContain("렌탈 계약을 완료하면");
  });

  it("계약 체결(dealsCount > 0) 시 100% 진행률과 전체 완료 상태로 전이되어야 한다", () => {
    const res = calculateOnboardingQuests({
      hasPhone: true,
      shareCount: 10,
      leadsCount: 4,
      dealsCount: 1,
    });
    expect(res.progressPercent).toBe(100);
    expect(res.completedCount).toBe(4);
    expect(res.isAllCompleted).toBe(true);
    expect(res.nextAction).toContain("모든 온보딩 퀘스트를 달성");
  });

  it("getQuestStepStatus 및 calculateNextStep 하위 호환 함수가 정상 동작해야 한다", () => {
    expect(getQuestStepStatus(1, 1)).toBe("active");
    expect(getQuestStepStatus(1, 2)).toBe("completed");
    expect(getQuestStepStatus(2, 1)).toBe("locked");
    expect(calculateNextStep(1)).toBe(2);
    expect(calculateNextStep(3)).toBe(4);
    expect(calculateNextStep(4)).toBe(4);
  });
});
