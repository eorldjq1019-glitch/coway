/**
 * adminDate.ts — KST 기준 날짜 포맷팅 유틸리티
 * PLAN: ADMIN_FIX_5_6 Task 1
 */
import { startOfDayKst } from "../../../shared/kst.js";

export const KST = "Asia/Seoul";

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
  const defaultOpts: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: KST,
    ...opts,
  };
  return new Intl.DateTimeFormat("ko-KR", defaultOpts).format(d);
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
    // startOfDayKst("2026-09-18") → new Date("2026-09-18T00:00:00+09:00")
    result.from = startOfDayKst(from).toISOString(); // 2026-09-17T15:00:00.000Z
  }
  if (to) {
    // to 날 KST 23:59:59.999 = 다음날 KST 00:00:00 - 1ms
    const endMs = startOfDayKst(to).getTime() + 24 * 60 * 60 * 1000 - 1;
    result.to = new Date(endMs).toISOString(); // 2026-09-18T14:59:59.999Z
  }
  return result;
}
