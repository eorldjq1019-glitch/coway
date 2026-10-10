/** 관리자 화면 공통 상태 문구(여러 화면에서 반복). 글자를 바꾸면 모든 관리자 화면에 반영된다. */
export const ADMIN_STATE_TEXT = {
  loadFailTitle: "조회 실패",
  loadFailDesc: "데이터를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.",
  retry: "다시 시도",
  saving: "저장 중...",
  branchLabel: "등록 지점",
  branchHq: "본사(지점 없음)",
  notifReadFail: "알림 읽음 처리에 실패했습니다. 잠시 후 다시 시도해 주세요.",
} as const;
