export interface FaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}

export const defaultFaqCategories = ["전체", "지원", "활동", "교육", "보험", "직장인"];

export const defaultFaqKeywords = ["지원 자격", "교육", "보험", "수수료", "직장인"];

export const fallbackFaqs: FaqItem[] = [
  { id: "eligibility", category: "지원", question: "지원 자격이 있나요?", answer: "만 19세 이상 내국인이라면 누구나 지원할 수 있어요. 성별, 연령, 학력, 경력, 직업은 무관합니다." },
  { id: "anyone", category: "활동", question: "정말 누구나 할 수 있나요?", answer: "상담 신청을 완료하면 담당자가 배정되어 교육안내부터 수수료 발생까지 활동하시는데 어려움이 없도록 적극 도와드릴 거예요." },
  { id: "training", category: "교육", question: "교육은 어떻게 진행되나요?", answer: "총 20분의 업무교육과 2시간의 산업안전교육, 12분의 정보보안교육 등 온라인 교육이 진행됩니다." },
  { id: "insurance", category: "보험", question: "산재/고용보험에 가입 되나요?", answer: "코웨이 파트너스는 코웨이와 근로계약 관계에 있는 직원이 아닙니다. 다만 관련 법령상 특수형태근로종사자로서 산재보험과 고용보험에 의무가입 됩니다.\n※ 관련 법령 및 코웨이 파트너스 운영 기준에 따름(기준: 2026-09)" },
  { id: "faq-work-notice", category: "직장인", question: "회사에 부업 사실이 통보되나요?", answer: "아닙니다. 코웨이 파트너스는 3.3% 사업소득으로 처리되어 회사나 외부 기관에 별도 통보되지 않습니다." },
  { id: "faq-work-insurance", category: "직장인", question: "현재 직장의 4대보험에 영향이 있나요?", answer: "직장 가입자의 4대보험 자격이나 납부 기준에 변동이 없으므로 안심하고 활동하실 수 있습니다." },
  { id: "faq-work-freedom", category: "직장인", question: "출퇴근이나 정해진 활동 시간이 있나요?", answer: "출퇴근이나 의무 실적 없이 원하는 시간에 스마트폰으로 자유롭게 활동하실 수 있습니다." },
];
