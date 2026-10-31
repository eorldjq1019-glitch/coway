export const REWARD_TEXT = {
  title: "장팀장렌탈 보상",
  contractNo: "계약번호",
  contractDate: "계약일",
  payableMonth: "정산 달",
  voidReason: "반려 사유",
  reason: "사유",

  statusLabel: {
    requested: "승인 대기",
    approved: "승인됨(정산 대기)",
    confirmed: "정산 확정",
    paid: "지급 완료",
    void: "취소·반려",
  },

  trackLabel: {
    contract: "계약 보상",
    referral: "소개 보상",
  },

  intakeIntentLabel: {
    consult: "상담 신청",
    apply: "바로 렌탈 신청",
    purchase: "구매 상담 문의",
    none: "기록 없음",
  },

  customerButton: "고객이 누른 버튼",
  noneRecord: "기록 없음",

  request: "보상 신청",
  approve: "승인",
  reject: "반려",
  cancel: "지급 전 취소",
  dialogCancel: "취소",
  dialogConfirm: "확인",

  noticeEligibleStage: "계약 완료 이후 단계에서 신청할 수 있습니다",
  noticeContractNoRule: "계약번호는 영문·숫자 6~30자입니다",

  confirmRequestTitle: "보상 신청",
  confirmRequestDesc: "이 계약번호로 보상을 신청할까요? 같은 계약번호는 다시 쓸 수 없습니다.",
  confirmApproveTitle: "보상 승인",
  confirmApproveDesc: "승인하면 정산 대상이 됩니다. 신청한 사람은 승인할 수 없습니다.",
  confirmRejectTitle: "보상 반려",
  confirmCancelTitle: "지급 전 취소",
  confirmVoidDesc: "사유를 남기고 처리합니다.",

  pendingApprovalTitle: "승인 대기 보상",
  emptyPending: "대기 중인 보상이 없습니다",
  customerName: "고객명",
  track: "트랙",
  partnerCode: "파트너 코드",
  requestedAt: "신청 시각",
  actions: "관리",

  requestSuccess: "보상 신청이 접수되었습니다.",
  approveSuccess: "보상이 승인되었습니다.",
  rejectSuccess: "보상이 반려되었습니다.",
  cancelSuccess: "보상이 취소되었습니다.",

  requestContractCheckbox: "회원이 직접 설명·계약까지 함 → 계약 보상 요청",
  requestedTrack: "요청 갈래",
  requestedTrackBadge: "계약 보상 요청",
  trackReason: "요청 사유",
  trackReasonPlaceholder: "계약 보상 요청 이유를 5자 이상 적어 주세요 (5~200자)",
  trackReasonRule: "계약 보상을 요청하려면 이유를 5자 이상 200자 이하로 적어 주세요",

  selectTrack: "보상 갈래 선택",
  decidedTrack: "최종 결정 갈래",
} as const;
