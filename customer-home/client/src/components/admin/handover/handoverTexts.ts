export const HANDOVER_TEXTS = {
  title: "지점 교대 인계·비상 공지",
  subtitle: "근무자 간 고객 특이사항 및 긴급 공지를 공유하고 확인을 기록합니다.",
  unackedOnly: "확인 대기 건만 보기",
  priorityUrgent: "긴급 공지",
  priorityImportant: "중요",
  priorityNormal: "일반",
  badgeUrgent: "긴급",
  badgeImportant: "중요",
  badgeNormal: "일반",
  inputPlaceholder: "다음 교대자에게 전달할 고객 특이사항 또는 지점 공지사항을 입력하세요...",
  submitBtn: "메모 등록",
  editBtn: "수정",
  deleteBtn: "삭제",
  saveBtn: "저장",
  cancelBtn: "취소",
  ackBtn: "확인",
  ackDonePrefix: "✓ 확인 완료:",
  editedLabel: "(수정됨)",
  unregisteredStaff: "이름 미등록 직원",
  prevDay: "◀ 전날",
  today: "오늘",
  nextDay: "다음날 ▶",
  backToToday: "오늘로 돌아가기",
  pastDateNotice: "과거 날짜의 인계 메모는 조회만 가능합니다.",
  loadMore: "더 보기",
  emptyList: "등록된 인계 사항이 없습니다.",
  emptyUnacked: "확인 대기 중인 인계 사항이 없습니다.",
  deleteConfirm: "정말 이 인계 메모를 삭제하시겠습니까?",
  toastAdded: "지점 인계 메모가 등록되었습니다.",
  toastAddFailed: "메모 등록 실패.",
  toastUpdated: "인계 메모가 수정되었습니다.",
  toastUpdateFailed: "메모 수정 실패.",
  toastDeleted: "인계 메모가 삭제되었습니다.",
  toastDeleteFailed: "메모 삭제 실패.",
  toastAcked: "인계 사항을 확인 완료(Acknowledge) 처리했습니다.",
  toastAckFailed: "확인 처리 실패.",
} as const;

export function shiftDay(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}
