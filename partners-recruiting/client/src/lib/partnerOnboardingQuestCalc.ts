export type QuestStepStatus = "completed" | "active" | "locked";

export interface PartnerQuestInput {
  hasPhone?: boolean | null;
  shareCount?: number | null;
  leadsCount?: number | null;
  dealsCount?: number | null;
}

export interface QuestItem {
  id: string;
  title: string;
  desc: string;
  completed: boolean;
}

export interface OnboardingQuestProgress {
  quests: QuestItem[];
  completedCount: number;
  totalCount: number;
  progressPercent: number;
  nextAction: string;
  isAllCompleted: boolean;
}

export function calculateOnboardingQuests(
  input?: PartnerQuestInput | null
): OnboardingQuestProgress {
  const q1 = Boolean(input?.hasPhone);
  const q2 = Number(input?.shareCount || 0) > 0;
  const q3 = Number(input?.leadsCount || 0) > 0;
  const q4 = Number(input?.dealsCount || 0) > 0;

  const quests: QuestItem[] = [
    {
      id: "quest_profile",
      title: "프로필 완성",
      desc: "정산 및 연락을 위한 기본 프로필과 전화번호를 등록하세요.",
      completed: q1,
    },
    {
      id: "quest_share",
      title: "첫 추천 링크 공유",
      desc: "발급된 고유 추천인 코드를 카카오톡 또는 SNS에 공유하세요.",
      completed: q2,
    },
    {
      id: "quest_lead",
      title: "첫 상담 유입",
      desc: "공유한 링크를 통해 첫 고객 상담이 접수되었습니다.",
      completed: q3,
    },
    {
      id: "quest_deal",
      title: "첫 계약 체결",
      desc: "추천 고객의 렌탈 계약이 체결되어 첫 수수료가 확정되었습니다.",
      completed: q4,
    },
  ];

  const completedCount = quests.filter((q) => q.completed).length;
  const totalCount = quests.length;
  const progressPercent = Math.round((completedCount / totalCount) * 100);

  let nextAction = "모든 온보딩 퀘스트를 달성하셨습니다! 계속해서 수익을 창출해 보세요.";
  if (!q1) {
    nextAction = "연락처를 입력하여 프로필을 완성하세요.";
  } else if (!q2) {
    nextAction = "고유 추천인 링크를 카카오톡 또는 SNS에 공유해 보세요.";
  } else if (!q3) {
    nextAction = "고객이 상담을 신청할 수 있도록 제품 특장점을 안내하세요.";
  } else if (!q4) {
    nextAction = "추천 고객이 렌탈 계약을 완료하면 첫 수수료가 발생합니다.";
  }

  return {
    quests,
    completedCount,
    totalCount,
    progressPercent,
    nextAction,
    isAllCompleted: completedCount === totalCount,
  };
}

export function getQuestStepStatus(step: number, currentStep: number): QuestStepStatus {
  if (currentStep > step) return "completed";
  if (currentStep === step) return "active";
  return "locked";
}

export function calculateNextStep(currentStep: number): number {
  return Math.min(4, Math.max(1, currentStep + 1));
}
