export const PARTNER_LEAD_TEXTS = {
  // Page Heading & Toolbar
  title: "장팀장렌탈 지원자 관리",
  subtitle: "지점 장팀장렌탈 지원서를 검토하고 추천인 코드를 발급하여 활동을 승인합니다.",
  refreshBtn: "새로고침",
  pipelineTablistAria: "장팀장렌탈 진행 단계 파이프라인",

  // Pipeline & Filter Tabs
  tabAll: "전체",
  tabNew: "지원 중",
  tabInterview: "지원 중",
  tabApproved: "승인 완료",
  tabRejected: "보류·탈락",

  // Inflow Filter
  sourceAll: "전체",
  sourceMeta: "Meta 광고",
  metaInflowCountPrefix: "Meta 유입 ",
  metaInflowCountSuffix: "명",

  // Search & Sort
  searchPlaceholder: "이름, 연락처, 담당자, 추천 코드로 검색",
  searchClear: "검색 초기화",
  sortLabel: "정렬 기준",
  sortLatest: "최신순",
  sortOldest: "오래된순",

  // Empty State & Portal Link Status
  emptyFiltered: "조건과 일치하는 장팀장렌탈 지원자가 없습니다.",
  portalLinkSent: "포털 링크 발송 완료",
  portalLinkNotSent: "⚠️ 포털 링크 미발송 (안내 문자 필요)",
  reissueRequested: "링크 재발급 요청",

  // Confirm dialogs & Toasts
  confirmApprove: "장팀장렌탈 신청을 승인하고 추천인 코드를 발급하시겠습니까?",
  confirmReject: "장팀장렌탈 신청을 정말 거절하시겠습니까?",
  toastApprovedPrefix: "추천인 코드 [",
  toastApprovedSuffix: "] 발급 완료",
  toastRejected: "장팀장렌탈 신청을 거절했습니다.",
  toastMemoSaved: "메모가 저장되었습니다.",
  statusAriaLabelSuffix: " 신청 상태",

  // Drawer Header & Status
  titleSuffix: "장팀장렌탈 지원자 상세",
  close: "닫기",
  devDelete: "삭제",
  devDeleteAria: "테스트·스팸·중복 접수 삭제(개발자 전용)",
  phone: "연락처",
  viewPhone: "번호 보기",
  callPhone: "전화 걸기",
  copyPhone: "번호 복사",
  remaskPhone: "다시 가리기",
  phoneCopied: "전화번호가 클립보드에 복사되었습니다.",
  unmaskFailed: "연락처 마스킹 해제에 실패했습니다.",

  // Contact Info
  contactInfoTitle: "연락처 및 희망 조건",
  email: "이메일",
  contactMethod: "희망 연락 방법",
  preferredTime: "희망 시간",
  unspecifiedTime: "세부 시간 미지정",
  createdAtPrefix: "접수",
  none: "-",

  // Support / Application Info
  applyInfoTitle: "지원 정보",
  region: "희망 지역",
  inflowRoute: "유입 경로",
  recommenderCode: "유입 추천코드",
  duplicateCount: "중복 지원",
  directInflow: "직접 유입",
  noUtm: "유입 경로 없음",
  unassigned: "미배정",

  // Approval Section
  approvalTitle: "장팀장렌탈 활동 승인",
  approvedStatus: "승인 완료",
  approvedCodePrefix: "발급 추천코드: ",
  rejectedStatus: "탈락(거절)",
  approveBtn: "정식 승인",
  rejectBtn: "거절",
  copyShareLink: "공정위 안심 추천링크 복사",
  copyShareLinkSuccess: "공정위 고지 문구가 자동 결합된 추천 링크가 복사되었습니다.",
  ftcNotice: "\n[공정위 지침 준수: 본 추천 링크를 통해 렌탈 계약 체결 시 작성자에게 소정의 수수료가 지급될 수 있습니다]",
  noCodeNotice: "승인 완료 후 추천인 코드가 발급됩니다.",

  // Controls Section
  controlsTitle: "담당 및 진행",
  assigneeLabel: "담당자",
  priorityLabel: "우선순위",
  resultLabel: "지원 진행 결과",
  resultUndecided: "미정",

  // Note Section
  noteTitle: "내부 메모",
  notePlaceholder: "지원자와 통화한 내용과 다음 조치를 기록하세요.",
  saveNote: "메모 저장",

  // Masking Modal
  modalTitleSuffix: "님 연락처 보기 — 사유 선택",
  modalDescription: "개인정보보호법 및 공정위 지침에 따라 1회용 조회 사유가 변경할 수 없는 감사 기록에 영구 기록됩니다.",
  modalWarning: "※ 허위 사유 입력 시 관련 법령에 의해 처벌받을 수 있습니다.",

  // Dialog & State
  emptyTitle: "지원자를 선택하세요",
  emptyDesc: "목록에서 지원자를 클릭하면 지원 내용 확인과 장팀장렌탈 승인을 진행할 수 있습니다.",
  loadErrorTitle: "정보를 불러오지 못했습니다",
  loadErrorDesc: "네트워크 또는 서버 상태를 확인 후 다시 시도해 주세요.",
  retry: "다시 시도",
} as const;

export const PARTNER_MASKING_REASONS = [
  { code: "partner_intro_call", label: "📞 장팀장렌탈 지원 안내 통화" },
  { code: "partner_schedule", label: "🗓️ 면접·상담 일정 조율" },
  { code: "partner_approval_notice", label: "✅ 승인·추천 코드 안내" },
  { code: "partner_settlement_notice", label: "💰 정산·세무 안내" },
] as const;

export const DEFAULT_CUSTOMER_MASKING_REASONS = [
  { code: "consultation_call", label: "📞 렌탈 상담 통화 진행" },
  { code: "installation_notice", label: "🚚 기사 설치 일정 안내" },
  { code: "as_support", label: "🛠️ 필터 및 A/S 접수 지원" },
  { code: "happy_call", label: "❤️ 설치 D+3일 안심 해피콜" },
] as const;

export const CONSULTATION_RESULT_OPTIONS = [
  "상담 예정",
  "관심 있음",
  "보류",
  "관심 없음",
  "전환 완료",
] as const;

export const PARTNER_RESULT_LABELS: Record<string, string> = {
  "상담 예정": "면접·상담 예정",
  "관심 있음": "지원 의사 있음",
  "보류": "보류",
  "관심 없음": "지원 의사 없음",
  "전환 완료": "활동 시작",
};
