export const PRODUCT_FORM_TEXT = {
  feeFromTable: "가격표가 있어 가격표의 최저 월 요금이 자동으로 저장됩니다.",
  conflict: "다른 사람이 먼저 이 제품을 수정했습니다. 목록을 새로 불러왔으니 다시 열어 수정하세요.",
  autoMatchLabel: "R2 이미지 매칭 점검",
  autoMatchPending: "점검 중...",
  autoMatchFail: "이미지 매칭 점검에 실패했습니다.",
  autoMatchResult: (m: number, a: number, u: number) =>
    `점검 결과(아직 저장 안 됨): 일치 ${m}건, 모호 ${a}건, 불일치 ${u}건 — 이 제품 이미지가 비어 있으면 칸에 채웠으니 저장을 눌러야 반영됩니다.`,
  visibleLabel: "체크하고 저장하면 고객 스토어에 공개",
} as const;
