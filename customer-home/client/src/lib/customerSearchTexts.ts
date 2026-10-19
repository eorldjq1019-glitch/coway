/**
 * customerSearchTexts.ts
 * Centralized UI text constants for UX2 Admin Customer Search & Lead Date Range.
 * Prevents Korean literal pollution in TSX files to pass check-i18n.
 */

export const DATE_RANGE_TEXTS = {
  today: "오늘",
  yesterday: "어제",
  thisWeek: "이번 주",
  month: "월별",
  custom: "직접",
  startDate: "시작일",
  endDate: "종료일",
  todayLabel: (dateStr: string) => `오늘(${dateStr})`,
  yesterdayLabel: (dateStr: string) => `어제(${dateStr})`,
  thisWeekLabel: (from: string, to: string) => `이번 주(${from}~${to})`,
  customLabel: (from: string, to: string) => `${from}~${to}`,
  monthLabel: (year: number, month: number | "ALL") =>
    `${year}년 ${month === "ALL" ? "전체" : `${month}월`}`,
  pipelineTitle: (rangeName: string, count: number) =>
    `📋 ${rangeName} 상담 파이프라인 (${count}건)`,
  pipelineSubtitle: "카드를 클릭하면 상세 고객 정보와 상담 타임라인 드로어가 열립니다.",
  emptyTitle: "상담 리드가 없습니다",
  emptyDesc: "선택한 기간에 접수된 상담 내역이 없습니다.",
} as const;

export const CUSTOMER_SEARCH_TEXTS = {
  placeholder: "이름·전화번호(뒤 4자리 가능)로 고객 찾기",
  searchBtn: "검색",
  closeBtn: "닫기",
  minCharsNotice: "이름 2자 이상 또는 전화번호를 넣어 주세요",
  noResults: "찾는 고객이 없어요. 전화번호는 전체 또는 뒤 4자리로 찾아 보세요.",
  last4DigitsNotice: "뒤 4자리는 최근 600건 안에서만 찾아요",
  thName: "이름",
  thPhone: "전화번호",
  thCreatedAt: "접수일",
  thStatus: "상태",
  searching: "검색 중...",
} as const;

export const STAGE_LABELS: Record<string, string> = {
  new: "신규 접수",
  "remote-request": "비대면 요청",
  consulting: "통화 상담 중",
  installation_review: "실측/방문 예약",
  won: "계약 체결",
  lost: "보류/취소",
};
