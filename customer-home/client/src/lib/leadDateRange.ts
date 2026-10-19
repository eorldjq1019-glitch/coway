import { ymdKst } from "../../../shared/kst";
import { DATE_RANGE_TEXTS } from "./customerSearchTexts";

export type LeadRange =
  | { kind: "month"; year: number; month: number | "ALL" }
  | { kind: "day"; from: string; to: string; mode?: "today" | "yesterday" | "thisWeek" | "custom" };

export type QuickRangeType = "today" | "yesterday" | "thisWeek";

function shiftDays(utcMs: number, deltaDays: number): string {
  const dt = new Date(utcMs + deltaDays * 86400000);
  const yr = dt.getUTCFullYear();
  const mo = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const da = String(dt.getUTCDate()).padStart(2, "0");
  return `${yr}-${mo}-${da}`;
}

export function quickRange(
  type: QuickRangeType,
  nowInput: Date | string | number = new Date()
): { kind: "day"; from: string; to: string; mode: "today" | "yesterday" | "thisWeek" } {
  const todayYmd = ymdKst(nowInput);
  const [y, m, d] = todayYmd.split("-").map(Number);
  const utcMs = Date.UTC(y, m - 1, d);
  const utcDay = new Date(utcMs).getUTCDay();
  const monOffset = (utcDay + 6) % 7;

  if (type === "today") {
    return { kind: "day", from: todayYmd, to: todayYmd, mode: "today" };
  }
  if (type === "yesterday") {
    const yst = shiftDays(utcMs, -1);
    return { kind: "day", from: yst, to: yst, mode: "yesterday" };
  }
  const monYmd = shiftDays(utcMs, -monOffset);
  return { kind: "day", from: monYmd, to: todayYmd, mode: "thisWeek" };
}

export function inRange(createdAt: any, range: LeadRange): boolean {
  if (createdAt === null || createdAt === undefined) return false;
  let rawDate: Date;
  if (typeof createdAt?.toDate === "function") {
    rawDate = createdAt.toDate();
  } else if (createdAt instanceof Date) {
    rawDate = createdAt;
  } else {
    rawDate = new Date(createdAt);
  }
  if (isNaN(rawDate.getTime())) return false;

  const ymd = ymdKst(rawDate);

  if (range.kind === "month") {
    const yr = Number(ymd.slice(0, 4));
    const mo = Number(ymd.slice(5, 7));
    if (yr !== range.year) return false;
    if (range.month !== "ALL" && mo !== range.month) return false;
    return true;
  }

  const min = range.from <= range.to ? range.from : range.to;
  const max = range.from <= range.to ? range.to : range.from;
  return ymd >= min && ymd <= max;
}

export function countByMonthKst(
  list: Array<{ createdAt?: any; preferredAt?: any }>,
  year: number
): Record<number, number> {
  const counts: Record<number, number> = {};
  for (const item of list) {
    const val = item.createdAt ?? item.preferredAt;
    if (val === null || val === undefined) continue;
    let d: Date;
    if (typeof (val as any)?.toDate === "function") {
      d = (val as any).toDate();
    } else if (val instanceof Date) {
      d = val;
    } else {
      d = new Date(val);
    }
    if (isNaN(d.getTime())) continue;
    const ymd = ymdKst(d);
    const yr = Number(ymd.slice(0, 4));
    const mo = Number(ymd.slice(5, 7));
    if (yr === year) {
      counts[mo] = (counts[mo] || 0) + 1;
    }
  }
  return counts;
}

function formatMmDd(ymd: string): string {
  const parts = ymd.split("-");
  return `${parts[1]}/${parts[2]}`;
}

export function formatRangeName(
  range: LeadRange,
  nowInput: Date | string | number = new Date()
): string {
  if (range.kind === "month") {
    return DATE_RANGE_TEXTS.monthLabel(range.year, range.month);
  }
  const nowYmd = ymdKst(nowInput);
  const [y, m, d] = nowYmd.split("-").map(Number);
  const utcMs = Date.UTC(y, m - 1, d);
  const ystYmd = shiftDays(utcMs, -1);
  const mode = range.mode;

  if (mode === "today" || (range.from === nowYmd && range.to === nowYmd)) {
    return DATE_RANGE_TEXTS.todayLabel(formatMmDd(range.from));
  }
  if (mode === "yesterday" || (range.from === ystYmd && range.to === ystYmd)) {
    return DATE_RANGE_TEXTS.yesterdayLabel(formatMmDd(range.from));
  }
  if (mode === "thisWeek") {
    return DATE_RANGE_TEXTS.thisWeekLabel(formatMmDd(range.from), formatMmDd(range.to));
  }
  return DATE_RANGE_TEXTS.customLabel(formatMmDd(range.from), formatMmDd(range.to));
}
