import { PARTNER_DASHBOARD_TEXT as T } from "./partnerDashboardTexts";

// PDTREND1C: 서버 날짜별 숫자(dashboardSeries)를 연·월·주·일·기간으로 묶는 순수 계산.
export type TrendPeriod = "year" | "month" | "week" | "day" | "range";
export interface YmdRange {
  from: string;
  to: string;
}
export type RangeError = "missing" | "order" | "future" | "tooLong";
export interface Buckets {
  labels: string[];
  cur: number[][];
  prev: number[][] | null;
  weekly: boolean;
}

export const RANGE_MAX_DAYS = 730;
export const RANGE_DAILY_MAX = 92;
const DAY_MS = 86_400_000;
const KST_MS = 9 * 3_600_000;
const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;
const LAST_N = { day: 30, week: 12, month: 12 } as const;

const ymdToMs = (ymd: string) => Date.parse(`${ymd}T00:00:00Z`);
const msToYmd = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const kstTodayYmd = (now: number = Date.now()) => msToYmd(now + KST_MS);
export const addDays = (ymd: string, n: number) => msToYmd(ymdToMs(ymd) + n * DAY_MS);
export const daysBetween = (from: string, to: string) => Math.round((ymdToMs(to) - ymdToMs(from)) / DAY_MS);
export const shortDay = (ymd: string) => `${Number(ymd.slice(5, 7))}/${Number(ymd.slice(8, 10))}`;

export function mondayOf(ymd: string): string {
  const dow = new Date(ymdToMs(ymd)).getUTCDay();
  return addDays(ymd, -((dow + 6) % 7));
}

export function validateRange(r: YmdRange, today: string): RangeError | null {
  const bad = (s: string) => !YMD_RE.test(s) || Number.isNaN(ymdToMs(s));
  if (bad(r.from) || bad(r.to)) return "missing";
  if (r.to < r.from) return "order";
  if (r.to > today) return "future";
  if (daysBetween(r.from, r.to) + 1 > RANGE_MAX_DAYS) return "tooLong";
  return null;
}

/** 보여줄 기간 + 직전 기간을 한 번에 요청한다(연은 4년, 직전 없음). 최대 1460일 */
export function requestRange(period: TrendPeriod, today: string, range: YmdRange): YmdRange {
  if (period === "day") return { from: addDays(today, -59), to: today };
  if (period === "week") return { from: addDays(mondayOf(today), -23 * 7), to: today };
  if (period === "month") {
    const first = Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 - 23, 1);
    return { from: msToYmd(first), to: today };
  }
  if (period === "year") return { from: `${Number(today.slice(0, 4)) - 3}-01-01`, to: today };
  const len = daysBetween(range.from, range.to) + 1;
  return { from: addDays(range.from, -len), to: range.to };
}

function groupBy(days: string[], key: (ymd: string) => string) {
  const groups: { key: string; idx: number[] }[] = [];
  days.forEach((d, i) => {
    const k = key(d);
    const last = groups[groups.length - 1];
    if (last && last.key === k) last.idx.push(i);
    else groups.push({ key: k, idx: [i] });
  });
  return groups;
}

function chunk(start: number, len: number, size: number): number[][] {
  const out: number[][] = [];
  for (let s = 0; s < len; s += size) {
    out.push(Array.from({ length: Math.min(size, len - s) }, (_, j) => start + s + j));
  }
  return out;
}

/** days 는 requestRange 로 요청한 날짜 배열 그대로. cur·prev 는 days 의 위치 묶음 */
export function makeBuckets(days: string[], period: TrendPeriod): Buckets {
  if (period === "range") {
    const len = Math.floor(days.length / 2);
    const weekly = len > RANGE_DAILY_MAX;
    const size = weekly ? 7 : 1;
    const cur = chunk(len, len, size);
    const labels = cur.map((g) => (weekly ? T.trendChunkLabel(shortDay(days[g[0]])) : shortDay(days[g[0]])));
    return { labels, cur, prev: chunk(0, len, size), weekly };
  }
  if (period === "year") {
    const groups = groupBy(days, (d) => d.slice(0, 4));
    return { labels: groups.map((g) => T.trendYearLabel(g.key)), cur: groups.map((g) => g.idx), prev: null, weekly: false };
  }
  const key = period === "week" ? mondayOf : period === "month" ? (d: string) => d.slice(0, 7) : (d: string) => d;
  const label = (k: string) =>
    period === "week" ? T.trendWeekLabel(shortDay(k)) : period === "month" ? `${k.slice(2, 4)}.${k.slice(5, 7)}` : shortDay(k);
  const groups = groupBy(days, key);
  const n = LAST_N[period];
  const cur = groups.slice(-n);
  const prev = groups.slice(-2 * n, -n);
  return {
    labels: cur.map((g) => label(g.key)),
    cur: cur.map((g) => g.idx),
    prev: prev.length === n ? prev.map((g) => g.idx) : null,
    weekly: false,
  };
}

export const sumGroups = (groups: number[][], values: number[]) =>
  groups.map((g) => g.reduce((acc, i) => acc + (values[i] ?? 0), 0));

export function bucketSpan(days: string[], groups: number[][] | null): YmdRange | null {
  if (!groups || groups.length === 0) return null;
  const lastGroup = groups[groups.length - 1];
  return { from: days[groups[0][0]] ?? "", to: days[lastGroup[lastGroup.length - 1]] ?? "" };
}
