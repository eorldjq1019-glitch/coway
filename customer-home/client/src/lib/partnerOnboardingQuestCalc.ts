export type QuestStepStatus = "completed" | "active" | "locked";

export function getQuestStepStatus(step: number, currentStep: number): QuestStepStatus {
  if (currentStep > step) return "completed";
  if (currentStep === step) return "active";
  return "locked";
}

export function calculateNextStep(currentStep: number): number {
  return Math.min(3, currentStep + 1);
}
