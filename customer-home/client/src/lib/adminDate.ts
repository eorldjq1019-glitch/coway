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
  hourCycle: "h23",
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

function getKstParts(d: Date): { year: number; month: number; day: number; hour: number; minute: number; ymd: string } {
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone: KST,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = f.formatToParts(d);
  let year = 0, month = 0, day = 0, hour = 0, minute = 0;
  for (const p of parts) {
    if (p.type === "year") year = parseInt(p.value, 10);
    else if (p.type === "month") month = parseInt(p.value, 10);
    else if (p.type === "day") day = parseInt(p.value, 10);
    else if (p.type === "hour") hour = parseInt(p.value, 10);
    else if (p.type === "minute") minute = parseInt(p.value, 10);
  }
  const ymd = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return { year, month, day, hour, minute, ymd };
}

/**
 * KST 기준으로 상대 시각 또는 절대 날짜를 포맷합니다.
 * 오늘: "오늘 18:34"
 * 어제: "어제 09:13"
 * 내일: "내일 09:00"
 * 올해: "10월 9일 11:52"
 * 이전/이후 년도: "2025.10.9 11:52"
 */
export function fmtRelativeKst(
  input: string | number | Date | null | undefined,
  nowInput: string | number | Date = Date.now()
): string {
  if (input === null || input === undefined) return "-";
  const d = input instanceof Date ? input : new Date(input as any);
  if (isNaN(d.getTime())) return "-";
  const n = nowInput instanceof Date ? nowInput : new Date(nowInput as any);
  if (isNaN(n.getTime())) return "-";

  const target = getKstParts(d);
  const now = getKstParts(n);

  const targetDayStart = new Date(`${target.ymd}T00:00:00+09:00`).getTime();
  const nowDayStart = new Date(`${now.ymd}T00:00:00+09:00`).getTime();
  const diffDays = Math.round((targetDayStart - nowDayStart) / (24 * 60 * 60 * 1000));

  const timeStr = `${String(target.hour).padStart(2, "0")}:${String(target.minute).padStart(2, "0")}`;

  if (diffDays === 0) return `오늘 ${timeStr}`;
  if (diffDays === -1) return `어제 ${timeStr}`;
  if (diffDays === 1) return `내일 ${timeStr}`;
  if (target.year === now.year) {
    return `${target.month}월 ${target.day}일 ${timeStr}`;
  }
  return `${target.year}.${target.month}.${target.day} ${timeStr}`;
}
