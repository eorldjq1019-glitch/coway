/**
 * 장팀장렌탈 파트너 탈퇴 처리 문구 정의.
 * TSX 파일 내 한글 리터럴 방지를 위해 모든 UI 텍스트를 집중 관리한다.
 */
export const PARTNER_WITHDRAW_TEXTS = {
  listTitle: "추천코드 상태 관리",
  loadingText: "추천코드 불러오는 중...",
  withdrawButton: "탈퇴 처리",
  badgePrefix: "탈퇴",
  formatBadge: (dateStr: string) => (dateStr ? `탈퇴 · ${dateStr}` : "탈퇴"),
  dialogTitle: "장팀장렌탈 파트너 탈퇴 처리",
  dialogNotice:
    "이 코드 링크로 오는 새 상담은 본사 실적으로 들어가요. 지금까지의 실적·정산 기록은 그대로 남아요. 파트너 실적 화면 접속도 막혀요. 되돌리려면 개발자에게 요청하세요.",
  reasonLabel: "탈퇴 사유 (필수 2자 이상)",
  reasonPlaceholder: "탈퇴 사유를 입력하세요 (2자 이상)",
  cancelButton: "취소",
  confirmButton: "탈퇴 처리",
  confirmingButton: "처리 중...",
  successToast: "탈퇴 처리가 완료되었습니다.",
  alreadyWithdrawnToast: "이미 탈퇴 처리된 추천 코드입니다.",
  errorToast: "탈퇴 처리 중 오류가 발생했습니다.",
  targetCodeLabel: "대상 추천인 코드",
} as const;

export function formatWithdrawDate(val: unknown): string {
  if (!val) return "";
  let d: Date;
  if (val instanceof Date) {
    d = val;
  } else if (
    typeof val === "object" &&
    val !== null &&
    "toDate" in val &&
    typeof (val as { toDate: () => Date }).toDate === "function"
  ) {
    d = (val as { toDate: () => Date }).toDate();
  } else if (
    typeof val === "object" &&
    val !== null &&
    "seconds" in val &&
    typeof (val as { seconds: number }).seconds === "number"
  ) {
    d = new Date((val as { seconds: number }).seconds * 1000);
  } else if (typeof val === "string" || typeof val === "number") {
    d = new Date(val);
  } else {
    return "";
  }
  if (isNaN(d.getTime())) return "";
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${m}/${day}`;
}
