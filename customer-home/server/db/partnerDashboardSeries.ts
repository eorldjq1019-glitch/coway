import type { BranchScope } from "../../shared/branchScope.js";
import { getAnalyticsEventsWithMeta } from "./analyticsEvents.js";
import { loadApplicantRowsCached } from "./partnerApplicants.js";
import { DAY_MS, KST_OFFSET_MS, classifySource, type ApplicantRow } from "./partnerDashboardCalc.js";

// PDTREND1: 현황 큰 추이 그래프용 날짜별 숫자. 화면이 연·월·주·일·기간으로 묶는다.
export const SERIES_MAX_DAYS = 1461;
export const BASE_SOURCE_LABELS = ["인스타그램", "장팀장 소개 링크", "직접·알 수 없음"] as const;
const EXTRA_SOURCE_LIMIT = 5;

export interface SeriesEvent {
  sid: string;
  ts: number;
  type?: string;
  name?: string;
}

export interface SeriesSource {
  label: string;
  counts: number[];
}

export interface SeriesRange {
  fromMs: number;
  dayCount: number;
}

// PDTREND1K: KST 로 옮긴 시각의 UTC 연·월·일 = KST 날짜(날마다 수천 번 불려 Intl 포매터 대신 직접 읽는다)
export function kstYmd(ms: number): string {
  const d = new Date(ms + KST_OFFSET_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

/** "YYYY-MM-DD"(KST) 두 개 → 시작일 KST 0시(UTC ms)와 날 수. 형식·순서·최대 길이를 어기면 null */
export function parseSeriesRange(from: string, to: string): SeriesRange | null {
  const toDayMs = (ymd: string): number | null => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
    if (!m) return null;
    const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) - KST_OFFSET_MS;
    return Number.isFinite(ms) && kstYmd(ms) === ymd ? ms : null;
  };
  const fromMs = toDayMs(from);
  const toMs = toDayMs(to);
  if (fromMs === null || toMs === null || toMs < fromMs) return null;
  const dayCount = Math.round((toMs - fromMs) / DAY_MS) + 1;
  if (dayCount > SERIES_MAX_DAYS) return null;
  return { fromMs, dayCount };
}

const zeros = (n: number) => new Array<number>(n).fill(0);
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

export function buildSeries(rows: ApplicantRow[], events: SeriesEvent[] | null, range: SeriesRange) {
  const { fromMs, dayCount } = range;
  const days = Array.from({ length: dayCount }, (_, i) => kstYmd(fromMs + i * DAY_MS));
  const dayIndex = (ms: number) => {
    const i = Math.floor((ms - fromMs) / DAY_MS);
    return i >= 0 && i < dayCount ? i : -1;
  };

  const recv = zeros(dayCount);
  const ok = zeros(dayCount);
  const srcMap = new Map<string, number[]>(BASE_SOURCE_LABELS.map((l) => [l, zeros(dayCount)]));
  for (const r of rows) {
    if (r.createdAtMs === null) continue;
    const i = dayIndex(r.createdAtMs);
    if (i < 0) continue;
    recv[i] += 1;
    if (r.partnerApprovalStatus === "approved") ok[i] += 1;
    const label = classifySource(r.utmSource, r.referralCode);
    let arr = srcMap.get(label);
    if (!arr) {
      arr = zeros(dayCount);
      srcMap.set(label, arr);
    }
    arr[i] += 1;
  }

  let visit: number[] | null = null;
  let start: number[] | null = null;
  if (events) {
    const v = days.map(() => new Set<string>());
    const s = days.map(() => new Set<string>());
    for (const e of events) {
      const i = dayIndex(e.ts);
      if (i < 0) continue;
      v[i].add(e.sid);
      if (e.name === "apply_start" || e.type === "apply_start") s[i].add(e.sid);
    }
    visit = v.map((x) => x.size);
    start = s.map((x) => x.size);
  }

  const base: SeriesSource[] = BASE_SOURCE_LABELS.map((label) => ({ label, counts: srcMap.get(label) ?? zeros(dayCount) }));
  const extra: SeriesSource[] = Array.from(srcMap.entries())
    .filter(([label]) => !(BASE_SOURCE_LABELS as readonly string[]).includes(label))
    .map(([label, counts]) => ({ label, counts }))
    .sort((a, b) => sum(b.counts) - sum(a.counts) || a.label.localeCompare(b.label, "ko"));
  const rest = extra.slice(EXTRA_SOURCE_LIMIT);
  const sources: SeriesSource[] = [...base, ...extra.slice(0, EXTRA_SOURCE_LIMIT)];
  if (rest.length > 0) {
    sources.push({ label: "기타", counts: days.map((_, i) => rest.reduce((acc, s) => acc + s.counts[i], 0)) });
  }

  return { days, visit, start, recv, ok, sources };
}

export async function loadPartnerDashboardSeries(scope: BranchScope, range: SeriesRange) {
  const { rows, truncated } = await loadApplicantRowsCached(scope);
  let events: SeriesEvent[] | null = null;
  let analyticsTruncated = false;
  if (scope.kind === "all") {
    try {
      const res = await getAnalyticsEventsWithMeta({
        app: "partners",
        fromTs: range.fromMs,
        toTs: range.fromMs + range.dayCount * DAY_MS - 1,
      });
      events = res.events;
      analyticsTruncated = res.truncated;
    } catch {
      console.warn("[partnerDashboardSeries] analytics failed");
      events = null;
    }
  }
  return { ...buildSeries(rows, events, range), truncated, analyticsTruncated };
}
