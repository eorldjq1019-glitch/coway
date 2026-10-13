export const PARTNER_LEADS_TEXT = {
  reviewHold: "심사 기록 남기기 (보류)",
  reviewApprove: "심사 기록 남기기 (승인 의견)",
  questInfo: (step: number) => `${step}단계 안내입니다. 실제 보상 지급은 정산 화면에서 처리됩니다.`,
  issueAndCopy: "새 포털 링크 만들어 복사",
  noCode: "추천 코드가 아직 없습니다. 먼저 '정식 파트너 승인'으로 코드를 발급하세요.",
  loading: "지원자 목록을 불러오는 중입니다…",
  loadError: "지원자 목록을 불러오지 못했습니다.",
} as const;
