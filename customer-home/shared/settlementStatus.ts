export type SettlementStatus = "open" | "closed" | "confirmed" | "paid";

/**
 * KST(UTC+9) 기준의 "YYYY-MM" 문자열을 반환한다.
 * now 인자가 주어지면 해당 시각의 KST 년월을 계산한다.
 */
export function currentYearMonthKst(now?: Date): string {
  const date = now ?? new Date();
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  const year = kst.getUTCFullYear();
  const month = String(kst.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

/** 정산 상태 한글 라벨 */
export function settlementStatusLabel(s: SettlementStatus): string {
  switch (s) {
    case "open":
      return "작성중";
    case "closed":
      return "마감";
    case "confirmed":
      return "확정";
    case "paid":
      return "지급완료";
    default:
      return s;
  }
}

/** 전체 확정 가능 여부 (closed 상태에서만 확정 가능) */
export function canConfirmAll(s: SettlementStatus): boolean {
  return s === "closed";
}

/** 지급 완료 처리 가능 여부 (confirmed 상태에서만 지급 처리 가능) */
export function canMarkPaid(s: SettlementStatus): boolean {
  return s === "confirmed";
}