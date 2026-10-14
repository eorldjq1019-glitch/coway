export const LEAD_INTAKE_TEXTS = {
  intentLabels: {
    consult: "제품 상담 문의",
    apply: "렌탈 신청",
    purchase: "구매 상담 문의",
  },
  interestCategories: "관심 품목",
  customerNote: "고객 메모",
  intakeButton: "신청 버튼",
} as const;

export type LeadIntakeIntent = keyof typeof LEAD_INTAKE_TEXTS.intentLabels;
