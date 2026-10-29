export interface FaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}

export const defaultFaqCategories = ["전체", "지원", "활동", "보험", "직장인"];

export const defaultFaqKeywords = ["비용", "지원 자격", "보험", "수수료", "직장인"];

export const fallbackFaqs: FaqItem[] = [
  { id: "faq-cost", category: "지원", question: "돈을 내야 하나요?", answer: "아니요. 가입비·교육비는 0원이고, 제품을 사야 하거나 실적을 채워야 하는 의무도 없어요. 상담 신청도 무료예요." },
  { id: "faq-what", category: "지원", question: "무슨 일을 하나요?", answer: "코웨이 정수기·공기청정기 같은 렌탈 제품이 필요한 지인을 소개하는 일이에요. 소개받은 분이 렌탈 계약을 하면 그 건에 대한 수수료를 받아요. 제품 설명과 계약 접수는 담당자와 전용 앱이 도와드려요." },
  { id: "faq-mlm", category: "활동", question: "다단계 아닌가요?", answer: "아니요. 다른 회원을 모집해서 받는 수당은 없어요. 내가 소개한 고객의 렌탈 계약에 대해서만 수수료가 생겨요." },
  { id: "faq-payout", category: "활동", question: "수수료는 언제, 어떻게 받나요?", answer: "계약이 확정된 다음 달 말일에 사업소득세 3.3%를 뗀 금액을 등록한 계좌로 입금해 드려요. 말일이 주말·공휴일이면 다음 영업일에 드려요." },
  { id: "eligibility", category: "지원", question: "지원 자격이 있나요?", answer: "만 19세 이상 내국인이라면 성별·연령·학력·경력·직업과 관계없이 지원할 수 있어요. 활동 승인 여부는 담당자 상담 후 결정돼요." },
  { id: "anyone", category: "활동", question: "정말 누구나 할 수 있나요?", answer: "상담 신청을 하시면 담당자가 배정되어 활동 방법부터 수수료 정산까지 안내해 드려요. 다만 활동 성과는 개인마다 다를 수 있어요." },
  { id: "insurance", category: "보험", question: "산재/고용보험에 가입 되나요?", answer: "코웨이 더좋은 공식대리점은 코웨이와 근로계약 관계에 있는 직원이 아닙니다. 다만 관련 법령상 특수형태근로종사자로서 산재보험과 고용보험에 의무가입 됩니다.\n※ 관련 법령 및 코웨이 더좋은 공식대리점 운영 기준에 따름(기준: 2026-09)" },
  { id: "faq-work-notice", category: "직장인", question: "회사에 부업 사실이 통보되나요?", answer: "활동 수입은 3.3% 사업소득으로 처리되며, 회사가 현재 직장에 따로 알리지는 않아요. 다만 연간 소득 규모에 따라 종합소득세 신고나 건강보험료 산정에 반영될 수 있으니 자세한 내용은 세무 전문가와 확인해 주세요." },
  { id: "faq-work-insurance", category: "직장인", question: "현재 직장의 4대보험에 영향이 있나요?", answer: "일반적으로 현재 직장의 4대보험 자격에는 영향이 없어요. 다만 사업소득이 일정 금액을 넘으면 건강보험료(소득월액 보험료)가 추가로 부과될 수 있어 개인 상황에 따라 확인이 필요해요." },
  { id: "faq-work-freedom", category: "직장인", question: "출퇴근이나 정해진 활동 시간이 있나요?", answer: "출퇴근이나 의무 실적 없이 원하는 시간에 스마트폰으로 자유롭게 활동하실 수 있습니다." },
];
