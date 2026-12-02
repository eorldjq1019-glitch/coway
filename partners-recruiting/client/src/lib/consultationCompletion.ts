export const supportedContactMethods = ["전화", "문자 메시지", "카카오톡"] as const;
export type SupportedContactMethod = (typeof supportedContactMethods)[number];

type CompletionGuide = {
  method: SupportedContactMethod;
  title: string;
  summary: string;
  nextStep: string;
  note: string;
};

const guides: Record<SupportedContactMethod, Omit<CompletionGuide, "method">> = {
  "전화": {
    title: "전화 상담으로 접수되었어요.",
    summary: "담당자가 선택하신 시간대에 전화로 렌탈 프리랜서 활동과 상담 절차를 안내드릴게요.",
    nextStep: "통화가 편한 장소와 시간을 확인해 주세요.",
    note: "부재중일 경우 안내 문자를 남겨드릴 수 있어요.",
  },
  "문자 메시지": {
    title: "문자 메시지 안내로 접수되었어요.",
    summary: "선택하신 시간대에 담당자가 문자로 상담 안내와 다음 절차를 보내드릴게요.",
    nextStep: "문자를 확인하신 뒤 편하실 때 답장해 주세요.",
    note: "상담 진행을 위해 추가 연락을 드릴 수 있어요.",
  },
  "카카오톡": {
    title: "카카오톡 안내로 접수되었어요.",
    summary: "담당자가 선택하신 시간대에 카카오톡 상담 가능 여부를 확인해 안내드릴게요.",
    nextStep: "카카오톡 알림 수신 상태를 확인해 주세요.",
    note: "카카오톡 연결이 어려운 경우 문자 또는 전화로 안내드릴 수 있어요.",
  },
};

export function getCompletionGuide(method: string | null): CompletionGuide {
  const safeMethod = supportedContactMethods.includes(method as SupportedContactMethod) ? method as SupportedContactMethod : "전화";
  return { method: safeMethod, ...guides[safeMethod] };
}

export function getCompletionTimeLabel(value: string | null): string {
  return value?.trim() || "선택하신 시간대";
}
