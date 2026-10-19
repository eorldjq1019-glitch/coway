export type LeadJunkReason = "test" | "spam" | "duplicate";

export const LEAD_JUNK_TEXTS = {
  deleteButton: "선택 삭제(테스트·스팸)",
  dialogTitle: "접수 선택 삭제",
  warningNotice:
    "고객 상담 화면에서 사라지고 이름·연락처가 지워집니다. 되돌릴 수 없어요. 계약 건은 법정 보관 대상이라 지우지 않습니다.",
  reasonLabel: "삭제 사유",
  reasonTest: "테스트",
  reasonSpam: "스팸",
  reasonDuplicate: "중복",
  memoLabel: "메모(선택)",
  memoPlaceholder: "메모(선택, 최대 200자)",
  cancelButton: "취소",
  confirmButton: (count: number) => `${count}건 삭제`,
  resultToast: (removed: number, kept: number) =>
    `${removed}건 삭제, 계약 ${kept}건은 보관`,
  errorToast: "삭제 처리 중 오류가 발생했습니다.",
} as const;
