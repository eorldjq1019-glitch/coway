/**
 * adminDate.ts — KST 기준 날짜 포맷팅 유틸리티
 * PLAN: ADMIN_FIX_5_6 Task 1
 */
import { startOfDayKst } from "../../../shared/kst.js";

export const KST = "Asia/Seoul";

const DEFAULT_OPTS: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  timeZone: KST,
};

/**
 * 날짜를 KST 기준으로 포맷합니다.
 * null / undefined / Invalid Date 는 "-" 반환.
 */
export function fmtKst(
  input: string | number | Date | null | undefined,
  opts?: Intl.DateTimeFormatOptions
): string {
  if (input === null || input === undefined) return "-";
  const d = input instanceof Date ? input : new Date(input as any);
  if (isNaN(d.getTime())) return "-";
  const options: Intl.DateTimeFormatOptions = opts
    ? { timeZone: KST, ...opts }
    : DEFAULT_OPTS;
  return new Intl.DateTimeFormat("ko-KR", options).format(d);
}

/**
 * YYYY-MM-DD 날짜 문자열을 KST 자정/자정-1ms 기준 UTC ISO 문자열로 변환합니다.
 * - from: KST 해당 날 00:00:00.000 → UTC ISO
 * - to:   KST 해당 날 23:59:59.999 → UTC ISO
 */
export function kstDayRangeIso(
  from?: string,
  to?: string
): { from?: string; to?: string } {
  const result: { from?: string; to?: string } = {};
  if (from) {
    result.from = startOfDayKst(from).toISOString();
  }
  if (to) {
    const endMs = startOfDayKst(to).getTime() + 24 * 60 * 60 * 1000 - 1;
    result.to = new Date(endMs).toISOString();
  }
  return result;
}
