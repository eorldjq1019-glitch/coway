/**
 * 휴가/배정 제외 기간 계산 및 상태 판정 순수 유틸리티
 */

export type LeaveStatus = "none" | "ended" | "scheduled" | "onLeave";

/**
 * 날짜 문자열 정리 및 유효한 달력 날짜(YYYY-MM-DD) 검증
 * 유효하지 않거나 빈 문자열이면 null 반환
 */
export function cleanDate(val: string | null | undefined): string | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const [yStr, mStr, dStr] = trimmed.split("-");
  const y = Number(yStr), m = Number(mStr), d = Number(dStr);
  if (y < 1000 || y > 9999 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  ) {
    return null;
  }
  return trimmed;
}

/**
 * 상담원이 오늘 날짜 기준 휴가 중인지 판정
 * - until 이 없으면 false
 * - from 이 없으면(기존 단일 날짜 데이터) until >= today 면 true
 * - from 이 있으면 from <= today && today <= until
 */
export function isOnLeave(
  rawFrom: string | null | undefined,
  rawUntil: string | null | undefined,
  rawToday: string
): boolean {
  const until = cleanDate(rawUntil);
  if (!until) return false;
  const today = cleanDate(rawToday) ?? rawToday.trim();
  const from = cleanDate(rawFrom);
  if (!from) {
    return until >= today;
  }
  return from <= today && today <= until;
}

/**
 * 휴가 상태 판정:
 * - "none": until 없음
 * - "ended": until < today
 * - "scheduled": from 이 있고 today < from
 * - "onLeave": 그 외(현재 휴가 중)
 */
export function leaveStatus(
  rawFrom: string | null | undefined,
  rawUntil: string | null | undefined,
  rawToday: string
): LeaveStatus {
  const until = cleanDate(rawUntil);
  if (!until) return "none";
  const today = cleanDate(rawToday) ?? rawToday.trim();
  if (until < today) return "ended";
  const from = cleanDate(rawFrom);
  if (from && today < from) return "scheduled";
  return "onLeave";
}

/**
 * 휴가 기간 일수 계산 (양끝 포함)
 * 둘 중 하나라도 없거나 유효하지 않거나 from > until 이면 null
 */
export function leaveDays(
  rawFrom: string | null | undefined,
  rawUntil: string | null | undefined
): number | null {
  const from = cleanDate(rawFrom);
  const until = cleanDate(rawUntil);
  if (!from || !until) return null;
  const [y1, m1, d1] = from.split("-").map(Number);
  const [y2, m2, d2] = until.split("-").map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  const diff = Math.round((t2 - t1) / 86400000);
  if (diff < 0) return null;
  return diff + 1;
}
