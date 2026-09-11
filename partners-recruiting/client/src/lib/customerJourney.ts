export type CustomerLeadStatus = "new" | "contacted" | "qualified" | "closed" | "archived";

const journeyByStatus: Record<CustomerLeadStatus, { index: number; label: string; nextAction: string; detail: string }> = {
  new: { index: 0, label: "접수 완료", nextAction: "담당자가 상담 희망 시간과 연락 방법을 확인하고 있어요.", detail: "희망 시간에 맞춰 첫 안내를 준비합니다." },
  contacted: { index: 1, label: "상담 안내 중", nextAction: "선택한 연락 방법으로 안내를 확인해 주세요.", detail: "궁금한 점은 상담 과정에서 편하게 말씀해 주세요." },
  qualified: { index: 2, label: "활동 준비 중", nextAction: "활동 도구와 필수 교육을 순서대로 확인해 보세요.", detail: "체크리스트를 완료하면 다음 준비를 더 쉽게 진행할 수 있어요." },
  closed: { index: 3, label: "안내 완료", nextAction: "안내가 완료되었습니다. 필요하면 다시 상담을 요청할 수 있어요.", detail: "새로운 문의는 상담 신청에서 남겨 주세요." },
  archived: { index: 3, label: "보관", nextAction: "이전 신청은 보관 상태입니다.", detail: "상담이 필요하면 새 신청을 남겨 주세요." },
};

export const customerJourneySteps = [
  { title: "신청 접수", description: "희망 시간과 연락 방법을 확인합니다." },
  { title: "상담 안내", description: "담당자가 선택한 방법으로 연락드립니다." },
  { title: "활동 준비", description: "교육과 시작 자료를 함께 확인합니다." },
  { title: "안내 완료", description: "필요한 경우 언제든 다시 문의할 수 있습니다." },
];

export function getCustomerJourney(status: CustomerLeadStatus) {
  return journeyByStatus[status];
}

export function getAssigneeGuide(assigneeName: string | null | undefined) {
  return assigneeName ? `${assigneeName} 담당자가 신청 내용을 확인하고 안내를 준비합니다.` : "코웨이 더좋은 공식대리점 운영팀이 신청 내용을 확인하고 담당자를 배정합니다.";
}
