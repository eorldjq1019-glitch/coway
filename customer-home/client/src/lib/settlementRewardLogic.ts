/**
 * KST(UTC+9) 기준의 최근 n개 년월("YYYY-MM") 문자열 목록을 반환한다.
 * 최신 달이 앞(인덱스 0)에 위치한다.
 */
export function recentMonths(now: Date = new Date(), n = 6): string[] {
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  let y = kst.getUTCFullYear();
  let m = kst.getUTCMonth() + 1;
  const result: string[] = [];
  for (let i = 0; i < n; i++) {
    result.push(`${y}-${String(m).padStart(2, "0")}`);
    m--;
    if (m === 0) {
      m = 12;
      y--;
    }
  }
  return result;
}

/** 대표 등급 여부 (president 또는 super_admin) */
export function isRepresentativeRole(role?: string | null): boolean {
  return role === "president" || role === "super_admin";
}

/** 팀장 이상 등급 여부 (manager, branch_manager, president, super_admin) */
export function isTeamLeaderOrAbove(role?: string | null): boolean {
  return role === "manager" || role === "branch_manager" || role === "president" || role === "super_admin";
}

/**
 * 회원별 지급 완료 체크 토글 가능 여부
 * 대표 등급 && 월 상태가 confirmed 또는 paid && 행 상태가 confirmed 또는 paid
 */
export function canTogglePaid(
  role?: string | null,
  monthStatus?: string | null,
  rowStatus?: string | null,
): boolean {
  if (!isRepresentativeRole(role)) return false;
  const validMonth = monthStatus === "confirmed" || monthStatus === "paid";
  const validRow = rowStatus === "confirmed" || rowStatus === "paid";
  return validMonth && validRow;
}

/**
 * 회원별 확정 가능 여부
 * 월 마감 상태(closed)이고 행 상태가 approved(확정 전)일 때만 확정 가능
 */
export function canConfirmRow(
  monthStatus?: string | null,
  rowStatus?: string | null,
): boolean {
  return monthStatus === "closed" && rowStatus === "approved";
}

/**
 * 사유 유효성 검사 (trim 기준 2~200자)
 */
export function isReasonValid(r?: string | null): boolean {
  if (typeof r !== "string") return false;
  const len = r.trim().length;
  return len >= 2 && len <= 200;
}

/**
 * 건수 포맷 (숫자 그대로 반환, 표시는 컴포넌트에서 상수로 처리)
 */
export function formatCounts(
  contracts?: number | null,
  referrals?: number | null,
): { contracts: number; referrals: number } {
  return {
    contracts: contracts ?? 0,
    referrals: referrals ?? 0,
  };
}
