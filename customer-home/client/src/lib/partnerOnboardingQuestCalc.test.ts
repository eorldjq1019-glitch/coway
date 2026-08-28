import { describe, it, expect } from "vitest";
import { getQuestStepStatus, calculateNextStep } from "./partnerOnboardingQuestCalc";

describe("partnerOnboardingQuestCalc", () => {
  it("determines step status correctly based on current step", () => {
    expect(getQuestStepStatus(1, 1)).toBe("active");
    expect(getQuestStepStatus(1, 2)).toBe("completed");
    expect(getQuestStepStatus(2, 1)).toBe("locked");
  });

  it("advances to next step capped at 3", () => {
    expect(calculateNextStep(1)).toBe(2);
    expect(calculateNextStep(2)).toBe(3);
    expect(calculateNextStep(3)).toBe(3);
  });
});
