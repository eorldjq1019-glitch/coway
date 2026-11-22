---
intent: PDTREND1C — 장팀장렌탈 현황에 큰 "지원 추이" 그래프(연·월·주·일·기간, 직전 기간 점선)와 항목별 체크 카드 2개(지원 흐름·어디서 왔나)를 붙인다(시안 7, 사장님 11-22 "묶어서 개발"). 서버 숫자는 앞 계약 PDTREND1S(9e183f0)의 partnerAdmin.dashboardSeries
risk: medium
owns:
  - "customer-home/client/src/components/admin/partner-dashboard/trendBuckets.ts"
  - "customer-home/client/src/components/admin/partner-dashboard/trendBuckets.test.ts"
  - "customer-home/client/src/components/admin/partner-dashboard/trendItems.ts"
  - "customer-home/client/src/components/admin/partner-dashboard/TrendLineChart.tsx"
  - "customer-home/client/src/components/admin/partner-dashboard/TrendItemCards.tsx"
  - "customer-home/client/src/components/admin/partner-dashboard/TrendPanel.tsx"
  - "customer-home/client/src/components/admin/partner-dashboard/TrendPanel.css"
  - "customer-home/client/src/components/admin/partner-dashboard/partnerDashboardTexts.ts"
  - "customer-home/client/src/components/admin/partner-dashboard/DashboardSections.tsx"
  - "customer-home/client/src/pages/AdminPartnerDashboard.tsx"
  - "customer-home/client/src/pages/AdminPartnerDashboard.test.tsx"
  - "customer-home/client/src/lib/adminHelp/screens/partners.ts"
tests_checked: "클로드가 11-22 레인 HEAD 9e183f0 에서 확인: FunnelCard·SourcesCard·FunnelData 는 DashboardSections.tsx:78-164 에만 정의되고 AdminPartnerDashboard.tsx:12-13·96-97 에서만 쓰인다. 지우는 글자 키(funnelTitle·funnelVisitors·funnelApplyStarts·funnelApplySubmits·funnelApproved·worstDrop·sourcesTitle·sourcesTotal·sourcesEmpty)는 DashboardSections.tsx 에서만 쓰인다(AdminOpsDashboard.tsx:112 의 opsDashboard.funnelTitle 은 다른 번역 키, StoreGuide 의 GUIDE_TEXT.sourcesTitle 은 다른 객체). countUnit·allScopeOnly 는 DashboardSideCards.tsx:69-78 이 계속 쓴다. 화면 시험은 AdminPartnerDashboard.test.tsx 하나이고 @/lib/trpc 목에 dashboardSummary 만 있어 dashboardSeries 목을 더해야 한다. 도움말 원본 해시는 scripts/check-admin-help.mjs(하네스 게이트)·check-admin-help.test.mjs 가 검사한다. 관리자 TSX 한글 리터럴 래칫은 scripts/check-i18n.mjs(현재 2081/2081)라 새 .tsx 에 한글 글자를 하나도 넣으면 안 된다."
owns_source: "클로드가 11-22 레인 HEAD 9e183f0 에서 직접 읽음: AdminPartnerDashboard.tsx(107줄: :11-16 DashboardSections import, :93 `      </div>` = pdash-kpis 끝, :94 `      <div className=\"pdash-grid\">`, :96 `        <FunnelCard funnel={d.funnel30} />`, :97 `        <SourcesCard sources={d.sources30} total={d.sourcesTotal} />`), DashboardSections.tsx(164줄: :5 fmtNum, :76 WaitingList 끝 `}`, :78-164 FunnelData·FunnelCard·SourcesCard), partnerDashboardTexts.ts(55줄: :34-38 funnel*, :41 worstDrop, :42-44 sources*, :54 `  complianceLabel: \"준법 경고\",`, :55 `} as const;`), AdminPartnerDashboard.test.tsx(139줄: :23-31 trpc 목, :84-94 beforeEach, :113-119 시험 3), partners.ts(:10 tasks 3번째, :13 cautions 첫째, :17-21 sourceFiles, :22 sourceHash), AdminPartnerDashboard.css(--admin-card·--admin-border·--admin-text-main·--admin-text-muted 사용), server/db/partnerDashboardSeries.ts(응답 모양 days·visit(null 가능)·start(null 가능)·recv·ok·sources[{label,counts}]·truncated·analyticsTruncated), server/procedures/partnerDashboard.ts(dashboardSeries 입력 {from,to} YYYY-MM-DD)"
verify: cd customer-home && npx tsc --noEmit && npx vitest run client/src/components/admin/partner-dashboard/trendBuckets.test.ts client/src/pages/AdminPartnerDashboard.test.tsx && npx vitest run scripts/check-admin-help.test.mjs && node scripts/check-admin-help.mjs && node scripts/check-i18n.mjs
attempt: 1
prior_failure:
  - none
open:
  - none
---

# PDTREND1C — 현황 "지원 추이" 큰 그래프 + 항목 체크 카드

작업 폴더: 레인 루트 `A:/lanes/coway-pdtrend1`. 경로는 `customer-home/` 기준. 모든 파일은 BOM 없는 UTF-8, 200줄 이하. 서버 파일은 건드리지 않는다.

**한글 규칙**: 새로 만드는 `.tsx` 파일(TrendLineChart·TrendItemCards·TrendPanel)과 고치는 `.tsx` 파일에는 한글 글자를 하나도 쓰지 않는다. 화면 글자는 전부 `partnerDashboardTexts.ts` 의 `T.*` 로 쓴다(`node scripts/check-i18n.mjs` 가 2081 을 넘으면 실패). `.ts` 파일(trendBuckets·trendItems·시험)에는 한글을 써도 된다.

폴더 약칭: `PD/` = `client/src/components/admin/partner-dashboard/`.

## 할 일

### 1. 실패하는 시험 먼저 — 새 파일 `PD/trendBuckets.test.ts`

아래를 그대로 만든다(2·3 의 파일이 없어 처음엔 실패한다).

```ts
import { describe, expect, it } from "vitest";
import {
  addDays,
  bucketSpan,
  daysBetween,
  kstTodayYmd,
  makeBuckets,
  mondayOf,
  requestRange,
  sumGroups,
  validateRange,
} from "./trendBuckets";
import { buildTrendItems } from "./trendItems";

const TODAY = "2026-11-22";
const R14 = { from: "2026-11-09", to: "2026-11-22" };
const daysOf = (r: { from: string; to: string }) =>
  Array.from({ length: daysBetween(r.from, r.to) + 1 }, (_, i) => addDays(r.from, i));

describe("trendBuckets 날짜 계산", () => {
  it("KST 오늘·더하기·사이 날 수·월요일", () => {
    expect(kstTodayYmd(Date.UTC(2026, 10, 21, 15, 0, 0))).toBe("2026-11-22");
    expect(kstTodayYmd(Date.UTC(2026, 10, 21, 14, 59, 0))).toBe("2026-11-21");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(daysBetween("2026-11-09", "2026-11-22")).toBe(13);
    expect(mondayOf("2026-11-22")).toBe("2026-11-16");
    expect(mondayOf("2026-11-16")).toBe("2026-11-16");
  });

  it("requestRange 는 보여줄 기간과 직전 기간을 함께 요청한다", () => {
    expect(requestRange("day", TODAY, R14)).toEqual({ from: "2026-09-24", to: TODAY });
    expect(requestRange("week", TODAY, R14)).toEqual({ from: "2026-06-08", to: TODAY });
    expect(requestRange("month", TODAY, R14)).toEqual({ from: "2024-12-01", to: TODAY });
    expect(requestRange("year", TODAY, R14)).toEqual({ from: "2023-01-01", to: TODAY });
    expect(requestRange("range", TODAY, R14)).toEqual({ from: "2026-10-26", to: TODAY });
  });

  it("validateRange 는 빈 값·순서·미래·730일 초과를 막는다", () => {
    expect(validateRange({ from: "", to: TODAY }, TODAY)).toBe("missing");
    expect(validateRange({ from: "2026-11-10", to: "2026-11-09" }, TODAY)).toBe("order");
    expect(validateRange({ from: "2026-11-10", to: "2026-11-23" }, TODAY)).toBe("future");
    expect(validateRange({ from: "2024-11-22", to: TODAY }, TODAY)).toBe("tooLong");
    expect(validateRange({ from: "2024-11-23", to: TODAY }, TODAY)).toBeNull();
    expect(validateRange(R14, TODAY)).toBeNull();
  });
});

describe("makeBuckets 묶기", () => {
  it("일: 최근 30일 + 직전 30일", () => {
    const days = daysOf(requestRange("day", TODAY, R14));
    const b = makeBuckets(days, "day");
    expect(b.labels.length).toBe(30);
    expect(b.labels[0]).toBe("10/24");
    expect(b.labels[29]).toBe("11/22");
    expect(b.cur[29]).toEqual([59]);
    expect(b.prev?.length).toBe(30);
    expect(b.prev?.[0]).toEqual([0]);
    expect(b.weekly).toBe(false);
  });

  it("주: 월요일 기준 12주 + 직전 12주, 마지막 주는 이번 주", () => {
    const days = daysOf(requestRange("week", TODAY, R14));
    const b = makeBuckets(days, "week");
    expect(b.labels.length).toBe(12);
    expect(b.labels[11]).toBe("11/16 주");
    expect(b.cur[11].length).toBe(7);
    expect(b.prev?.length).toBe(12);
  });

  it("월: 12개월 + 직전 12개월", () => {
    const days = daysOf(requestRange("month", TODAY, R14));
    const b = makeBuckets(days, "month");
    expect(b.labels.length).toBe(12);
    expect(b.labels[0]).toBe("25.12");
    expect(b.labels[11]).toBe("26.11");
    expect(b.prev?.length).toBe(12);
  });

  it("연: 4년을 나란히, 직전 기간 없음", () => {
    const days = daysOf(requestRange("year", TODAY, R14));
    const b = makeBuckets(days, "year");
    expect(b.labels).toEqual(["2023년", "2024년", "2025년", "2026년"]);
    expect(b.prev).toBeNull();
  });

  it("기간 14일: 하루씩, 앞 절반이 직전 기간", () => {
    const days = daysOf(requestRange("range", TODAY, R14));
    const b = makeBuckets(days, "range");
    expect(b.weekly).toBe(false);
    expect(b.labels.length).toBe(14);
    expect(b.labels[0]).toBe("11/9");
    expect(b.cur[0]).toEqual([14]);
    expect(b.prev?.[0]).toEqual([0]);
  });

  it("기간 100일: 7일씩 묶고 마지막 묶음은 2일", () => {
    const r = { from: addDays(TODAY, -99), to: TODAY };
    const days = daysOf(requestRange("range", TODAY, r));
    const b = makeBuckets(days, "range");
    expect(b.weekly).toBe(true);
    expect(b.cur.length).toBe(15);
    expect(b.cur[14].length).toBe(2);
    expect(b.prev?.length).toBe(15);
    expect(b.labels[0]).toBe(`${Number(r.from.slice(5, 7))}/${Number(r.from.slice(8, 10))}~`);
  });

  it("sumGroups·bucketSpan", () => {
    expect(sumGroups([[0, 1], [2]], [1, 2, 3])).toEqual([3, 3]);
    const days = daysOf(R14);
    expect(bucketSpan(days, [[0, 1], [2, 13]])).toEqual({ from: "2026-11-09", to: "2026-11-22" });
    expect(bucketSpan(days, null)).toBeNull();
  });
});

describe("buildTrendItems 항목", () => {
  const range = requestRange("range", TODAY, R14);
  const days = daysOf(range);
  const n = days.length;
  const fill = (v: number) => new Array<number>(n).fill(v);
  const b = makeBuckets(days, "range");

  it("방문 숫자가 없으면(지점 권한) 방문·쓰기 시작 합계는 null, 그만둔 사람도 null", () => {
    const res = buildTrendItems(
      { days, visit: null, start: null, recv: fill(1), ok: fill(0), sources: [{ label: "인스타그램", counts: fill(1) }] },
      b,
      false,
    );
    expect(res.funnel.map((f) => f.key)).toEqual(["visit", "start", "recv", "ok"]);
    expect(res.funnel[0].total).toBeNull();
    expect(res.funnel[0].values).toBeNull();
    expect(res.funnel[2].total).toBe(14);
    expect(res.funnel[2].prev).toBeNull();
    expect(res.dropoff).toBeNull();
    expect(res.sources[0].key).toBe("src:인스타그램");
    expect(res.sources[0].desc).toContain("인스타그램");
  });

  it("겹쳐 보기면 직전 값이 붙고, 그만둔 사람 = 쓰기 시작 − 제출(0 아래로 안 내려감)", () => {
    const res = buildTrendItems(
      { days, visit: fill(5), start: fill(2), recv: fill(1), ok: fill(0), sources: [{ label: "naver", counts: fill(0) }] },
      b,
      true,
    );
    expect(res.funnel[1].total).toBe(28);
    expect(res.funnel[1].prev?.length).toBe(14);
    expect(res.dropoff).toBe(14);
    expect(res.sources[0].desc).toContain("utm");
    const low = buildTrendItems({ days, visit: fill(0), start: fill(0), recv: fill(1), ok: fill(0), sources: [] }, b, false);
    expect(low.dropoff).toBe(0);
  });
});
```

### 2. 새 파일 `PD/trendBuckets.ts` — 그대로 만든다

```ts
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
```

### 3. 새 파일 `PD/trendItems.ts` — 그대로 만든다

```ts
import { PARTNER_DASHBOARD_TEXT as T } from "./partnerDashboardTexts";
import { sumGroups, type Buckets } from "./trendBuckets";

export const TREND_COLORS = [
  "#2a78d6", "#eb6834", "#1baf7a", "#6250d6", "#eda100", "#008300",
  "#e87ba4", "#0891b2", "#a16207", "#64748b", "#be123c",
] as const;

export interface SeriesData {
  days: string[];
  visit: number[] | null;
  start: number[] | null;
  recv: number[];
  ok: number[];
  sources: { label: string; counts: number[] }[];
}

export interface TrendItem {
  key: string;
  name: string;
  desc: string;
  color: string;
  values: number[] | null;
  prev: number[] | null;
  total: number | null;
}

const FUNNEL_KEYS = ["visit", "start", "recv", "ok"] as const;
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

function makeItem(
  key: string, name: string, desc: string, color: string,
  raw: number[] | null, b: Buckets, compare: boolean,
): TrendItem {
  const values = raw ? sumGroups(b.cur, raw) : null;
  const prev = raw && compare && b.prev ? sumGroups(b.prev, raw) : null;
  return { key, name, desc, color, values, prev, total: values ? sum(values) : null };
}

export function buildTrendItems(data: SeriesData, b: Buckets, compare: boolean) {
  const funnel = FUNNEL_KEYS.map((k, i) =>
    makeItem(k, T.trendItems[k].name, T.trendItems[k].desc, TREND_COLORS[i], data[k], b, compare),
  );
  const sources = data.sources.map((s, j) =>
    makeItem(
      `src:${s.label}`, s.label, T.trendSourceDesc[s.label] ?? T.trendSourceUtmDesc,
      TREND_COLORS[(4 + j) % TREND_COLORS.length], s.counts, b, compare,
    ),
  );
  const startTotal = funnel[1].total;
  const recvTotal = funnel[2].total;
  const dropoff = startTotal !== null && recvTotal !== null ? Math.max(0, startTotal - recvTotal) : null;
  return { funnel, sources, dropoff };
}
```

### 4. `PD/partnerDashboardTexts.ts` — 글자 키 지우기·더하기

4-1. 아래 9개 키 줄을 지운다(:34-38, :41, :42-44): `funnelTitle`, `funnelVisitors`, `funnelApplyStarts`, `funnelApplySubmits`, `funnelApproved`, `worstDrop`, `sourcesTitle`, `sourcesTotal`, `sourcesEmpty`. `countUnit`(:39)·`allScopeOnly`(:40) 와 나머지 키는 그대로 둔다.

4-2. 줄 `  complianceLabel: "준법 경고",` 바로 아래(`} as const;` 위)에 그대로 넣는다:

```ts
  trendTitle: "지원 추이",
  trendCompare: "직전 기간 겹쳐 보기",
  trendPeriods: { year: "연", month: "월", week: "주", day: "일", range: "기간" },
  trendPeriodAria: "묶는 단위",
  trendRangeText: (from: string, to: string) => `${from} ~ ${to}`,
  trendPrevText: (from: string, to: string) => `점선: ${from} ~ ${to}`,
  trendPrevShort: "직전",
  trendPrevNote: "연 단위는 4년을 나란히 보여줘서 겹쳐 보기가 없어요",
  trendFromAria: "시작일",
  trendToAria: "종료일",
  trendApply: "적용",
  trendRangeHint: "92일까지는 하루씩, 넘으면 7일씩 묶어요 (최대 730일)",
  trendRangeErrors: {
    missing: "시작일과 종료일을 모두 골라 주세요",
    order: "종료일이 시작일보다 앞서요",
    future: "오늘 이후 날짜는 고를 수 없어요",
    tooLong: "최대 730일까지 볼 수 있어요",
  },
  trendWeeklyNote: "92일이 넘어서 7일씩 묶어 보여요",
  trendChartAria: (unit: string, n: number) => `지원 추이 그래프, ${unit} 단위, 항목 ${n}개`,
  trendLoading: "추이를 불러오는 중이에요",
  trendError: "추이를 불러오지 못했어요. 잠시 뒤 새로고침해 주세요",
  trendEmpty: "아래 목록에서 그래프에 넣을 항목을 체크해 주세요",
  trendVisitNote: "지원 페이지 방문은 숫자가 커서 다른 선이 납작해 보일 수 있어요",
  trendAnalyticsTruncated: "기간이 길어 방문·쓰기 시작은 일부만 셌어요",
  trendFunnelTitle: "지원 흐름",
  trendSourcesTitle: "어디서 왔나",
  trendItems: {
    visit: { name: "지원 페이지 방문", desc: "장팀장렌탈 지원 페이지를 연 사람 수(하루에 한 번만 셈)" },
    start: { name: "지원서 쓰기 시작", desc: "지원서 첫 칸을 입력하기 시작한 사람 수" },
    recv: { name: "지원서 제출 완료", desc: "지원서를 끝까지 내서 접수된 건수" },
    ok: { name: "승인 완료", desc: "그 기간에 접수된 지원서 중 승인까지 된 건수" },
  },
  trendDropoff: (nText: string) => `쓰다가 그만둔 사람 ${nText}명`,
  trendSourceDesc: {
    "인스타그램": "인스타그램 프로필·게시물·스토리 링크로 들어온 지원",
    "장팀장 소개 링크": "장팀장이 나눠 준 소개 링크(추천 코드)로 들어온 지원",
    "직접·알 수 없음": "주소를 직접 쳤거나 들어온 곳 표시가 없는 지원",
    "기타": "위 목록에 없는 나머지 유입을 합친 것",
  } as Partial<Record<string, string>>,
  trendSourceUtmDesc: "링크에 붙은 유입 표시(utm)로 구분한 곳",
  trendCount: (nText: string) => `${nText}건`,
  trendOnCount: (on: number, total: number) => `${on}/${total}개 켬`,
  trendWeekLabel: (md: string) => `${md} 주`,
  trendYearLabel: (y: string) => `${y}년`,
  trendChunkLabel: (md: string) => `${md}~`,
```

### 5. 새 파일 `PD/TrendLineChart.tsx` — 그대로 만든다(한글 없음)

```tsx
import React, { useEffect, useRef, useState } from "react";

export interface ChartSeries {
  key: string;
  name: string;
  color: string;
  values: number[];
  prev: number[] | null;
}

interface Props {
  labels: string[];
  series: ChartSeries[];
  bars: boolean;
  ariaLabel: string;
  prevLabel: string;
  format: (n: number) => string;
}

const H = 280;
const PAD = { l: 40, r: 12, t: 12, b: 28 };

export function niceStep(maxV: number): number {
  const raw = Math.max(1, maxV) / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const m = [1, 2, 5, 10].find((c) => c * pow >= raw) ?? 10;
  return Math.max(1, m * pow);
}

export function TrendLineChart({ labels, series, bars, ariaLabel, prevLabel, format }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(640);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const cw = entries[0]?.contentRect.width;
      if (cw) setW(Math.max(280, Math.round(cw)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = labels.length;
  const plotW = w - PAD.l - PAD.r;
  const plotH = H - PAD.t - PAD.b;
  const maxV = Math.max(0, ...series.flatMap((s) => [...s.values, ...(s.prev ?? [])]));
  const step = niceStep(maxV);
  const top = Math.max(step, Math.ceil(maxV / step) * step);
  const y = (v: number) => PAD.t + plotH - (v / top) * plotH;
  const slot = plotW / Math.max(1, n);
  const x = (i: number) => (bars || n === 1 ? PAD.l + slot * (i + 0.5) : PAD.l + (i * plotW) / (n - 1));
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, k) => k * step);
  const every = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(plotW / 48))));
  const line = (vals: number[]) => vals.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const barW = (slot * 0.7) / Math.max(1, series.length);
  const base = PAD.t + plotH;

  return (
    <div className="ptrend-chart" ref={wrapRef} onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${w} ${H}`} width="100%" height={H} role="img" aria-label={ariaLabel}>
        {ticks.map((t) => (
          <g key={t}>
            <line className="ptrend-grid" x1={PAD.l} x2={w - PAD.r} y1={y(t)} y2={y(t)} />
            <text className="ptrend-axis" x={PAD.l - 6} y={y(t) + 4} textAnchor="end">{format(t)}</text>
          </g>
        ))}
        {labels.map((l, i) =>
          (n - 1 - i) % every === 0 ? (
            <text key={`x${i}`} className="ptrend-axis" x={x(i)} y={H - 8} textAnchor="middle">{l}</text>
          ) : null,
        )}
        {bars
          ? series.map((s, si) =>
              s.values.map((v, i) => (
                <rect key={`${s.key}${i}`} x={PAD.l + slot * i + slot * 0.15 + barW * si} y={y(v)}
                  width={Math.max(1, barW - 2)} height={base - y(v)} fill={s.color} rx={2} />
              )),
            )
          : series.map((s) => (
              <g key={s.key}>
                {series.length === 1 && n > 1 ? (
                  <path d={`${line(s.values)} L${x(n - 1)},${base} L${x(0)},${base} Z`} fill={s.color} opacity={0.12} />
                ) : null}
                {s.prev ? (
                  <path d={line(s.prev)} fill="none" stroke={s.color} strokeWidth={2} strokeDasharray="5 4" opacity={0.6} />
                ) : null}
                <path d={line(s.values)} fill="none" stroke={s.color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
                {n <= 31 ? s.values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={hover === i ? 4 : 2.5} fill={s.color} />) : null}
              </g>
            ))}
        {hover !== null ? <line className="ptrend-guide" x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={base} /> : null}
        {labels.map((_, i) => (
          <rect key={`h${i}`} x={x(i) - slot / 2} y={PAD.t} width={slot} height={plotH} fill="transparent"
            onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} />
        ))}
      </svg>
      {hover !== null ? (
        <div className="ptrend-tip" style={{ left: Math.min(Math.max(x(hover), 90), w - 90) }}>
          <div className="ptrend-tip-label">{labels[hover]}</div>
          {series.map((s) => (
            <div key={s.key} className="ptrend-tip-row">
              <span className="ptrend-dot" style={{ background: s.color }} aria-hidden="true" />
              <span>{s.name}</span>
              <b>{format(s.values[hover] ?? 0)}</b>
              {s.prev ? <span className="ptrend-tip-prev">{`${prevLabel} ${format(s.prev[hover] ?? 0)}`}</span> : null}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
```

### 6. 새 파일 `PD/TrendItemCards.tsx` — 그대로 만든다(한글 없음)

```tsx
import React, { useEffect, useRef } from "react";
import { PARTNER_DASHBOARD_TEXT as T } from "./partnerDashboardTexts";
import type { TrendItem } from "./trendItems";

interface Props {
  title: string;
  items: TrendItem[];
  on: Record<string, boolean>;
  onToggle: (key: string) => void;
  onToggleAll: (keys: string[], next: boolean) => void;
  note?: string | null;
  format: (n: number) => string;
}

export function TrendItemCard({ title, items, on, onToggle, onToggleAll, note, format }: Props) {
  const avail = items.filter((it) => it.total !== null);
  const checkedCount = avail.filter((it) => on[it.key]).length;
  const all = avail.length > 0 && checkedCount === avail.length;
  const some = checkedCount > 0 && !all;
  const headRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (headRef.current) headRef.current.indeterminate = some;
  }, [some]);

  return (
    <section className="ptrend-card">
      <label className="ptrend-card-head">
        <input
          ref={headRef}
          type="checkbox"
          checked={all}
          disabled={avail.length === 0}
          onChange={() => onToggleAll(avail.map((it) => it.key), !all)}
        />
        <span className="ptrend-card-title">{title}</span>
        <span className="ptrend-card-count">{T.trendOnCount(checkedCount, avail.length)}</span>
      </label>
      {items.map((it) => {
        const disabled = it.total === null;
        return (
          <label key={it.key} className="ptrend-item" aria-disabled={disabled || undefined}>
            <input type="checkbox" checked={!disabled && Boolean(on[it.key])} disabled={disabled} onChange={() => onToggle(it.key)} />
            <span className="ptrend-dot" style={{ background: it.color }} aria-hidden="true" />
            <span className="ptrend-item-text">
              <span className="ptrend-name">{it.name}</span>
              <span className="ptrend-desc">{it.desc}</span>
            </span>
            <span className="ptrend-total">{it.total === null ? T.allScopeOnly : T.trendCount(format(it.total))}</span>
          </label>
        );
      })}
      {note ? <p className="ptrend-note">{note}</p> : null}
    </section>
  );
}
```

### 7. 새 파일 `PD/TrendPanel.tsx` — 그대로 만든다(한글 없음)

```tsx
import React, { useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";
import { PARTNER_DASHBOARD_TEXT as T } from "./partnerDashboardTexts";
import {
  addDays, bucketSpan, kstTodayYmd, makeBuckets, requestRange, validateRange,
  type RangeError, type TrendPeriod, type YmdRange,
} from "./trendBuckets";
import { buildTrendItems } from "./trendItems";
import { TrendLineChart } from "./TrendLineChart";
import { TrendItemCard } from "./TrendItemCards";
import "./TrendPanel.css";

const fmtNum = (n: number) => new Intl.NumberFormat("ko-KR").format(n);
const PERIODS: TrendPeriod[] = ["year", "month", "week", "day", "range"];
const DEFAULT_ON: Record<string, boolean> = { start: true, recv: true, ok: true };

export function TrendPanel() {
  const today = kstTodayYmd();
  const [period, setPeriod] = useState<TrendPeriod>("day");
  const [compare, setCompare] = useState(false);
  const [on, setOn] = useState<Record<string, boolean>>(DEFAULT_ON);
  const [draft, setDraft] = useState<YmdRange>(() => ({ from: addDays(today, -13), to: today }));
  const [range, setRange] = useState<YmdRange>(draft);
  const [rangeError, setRangeError] = useState<RangeError | null>(null);

  const req = requestRange(period, today, range);
  const q = trpc.partnerAdmin.dashboardSeries.useQuery(req, { staleTime: 60_000 });
  const raw = q.data;
  const data = raw && raw.days[0] === req.from && raw.days[raw.days.length - 1] === req.to ? raw : null;
  const useCompare = compare && period !== "year";

  const view = useMemo(() => {
    if (!data) return null;
    const b = makeBuckets(data.days, period);
    return { b, ...buildTrendItems(data, b, useCompare) };
  }, [data, period, useCompare]);

  const toggle = (key: string) => setOn((o) => ({ ...o, [key]: !o[key] }));
  const toggleAll = (keys: string[], next: boolean) =>
    setOn((o) => ({ ...o, ...Object.fromEntries(keys.map((k) => [k, next])) }));
  const applyRange = () => {
    const err = validateRange(draft, today);
    setRangeError(err);
    if (!err) setRange(draft);
  };

  const items = view ? [...view.funnel, ...view.sources] : [];
  const series = items
    .filter((it) => on[it.key] && it.values !== null)
    .map((it) => ({ key: it.key, name: it.name, color: it.color, values: it.values ?? [], prev: it.prev }));
  const curSpan = view && data ? bucketSpan(data.days, view.b.cur) : null;
  const prevSpan = view && data && useCompare ? bucketSpan(data.days, view.b.prev) : null;

  let body: React.ReactNode;
  if (q.isError) body = <p className="ptrend-state">{T.trendError}</p>;
  else if (!view) body = <p className="ptrend-state">{T.trendLoading}</p>;
  else if (series.length === 0) body = <p className="ptrend-state">{T.trendEmpty}</p>;
  else
    body = (
      <TrendLineChart
        labels={view.b.labels}
        series={series}
        bars={period === "year"}
        ariaLabel={T.trendChartAria(T.trendPeriods[period], series.length)}
        prevLabel={T.trendPrevShort}
        format={fmtNum}
      />
    );

  return (
    <>
      <section className="ptrend" aria-labelledby="ptrend-title">
        <div className="ptrend-head">
          <div>
            <h2 id="ptrend-title" className="ptrend-title">{T.trendTitle}</h2>
            {curSpan ? (
              <p className="ptrend-range">
                {T.trendRangeText(curSpan.from, curSpan.to)}
                {prevSpan ? ` · ${T.trendPrevText(prevSpan.from, prevSpan.to)}` : ""}
              </p>
            ) : null}
          </div>
          <div className="ptrend-controls">
            <div className="ptrend-periods" role="group" aria-label={T.trendPeriodAria}>
              {PERIODS.map((p) => (
                <button key={p} type="button" className="ptrend-period" aria-pressed={period === p} onClick={() => setPeriod(p)}>
                  {T.trendPeriods[p]}
                </button>
              ))}
            </div>
            <label className="ptrend-compare" title={period === "year" ? T.trendPrevNote : undefined}>
              <input type="checkbox" checked={useCompare} disabled={period === "year"} onChange={(e) => setCompare(e.target.checked)} />
              {T.trendCompare}
            </label>
          </div>
        </div>
        {period === "range" ? (
          <div className="ptrend-rangebar">
            <input type="date" aria-label={T.trendFromAria} value={draft.from} max={today}
              onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
            <span aria-hidden="true">~</span>
            <input type="date" aria-label={T.trendToAria} value={draft.to} max={today}
              onChange={(e) => setDraft({ ...draft, to: e.target.value })} />
            <button type="button" className="ptrend-period" onClick={applyRange}>{T.trendApply}</button>
            {rangeError ? (
              <span className="ptrend-error" role="alert">{T.trendRangeErrors[rangeError]}</span>
            ) : (
              <span className="ptrend-hint">{T.trendRangeHint}</span>
            )}
          </div>
        ) : null}
        {body}
        {view?.b.weekly ? <p className="ptrend-note">{T.trendWeeklyNote}</p> : null}
        {on.visit && view?.funnel[0].values ? <p className="ptrend-note">{T.trendVisitNote}</p> : null}
        {data?.analyticsTruncated ? <p className="ptrend-note">{T.trendAnalyticsTruncated}</p> : null}
      </section>
      {view ? (
        <div className="ptrend-cards">
          <TrendItemCard title={T.trendFunnelTitle} items={view.funnel} on={on} onToggle={toggle} onToggleAll={toggleAll}
            note={view.dropoff !== null ? T.trendDropoff(fmtNum(view.dropoff)) : null} format={fmtNum} />
          <TrendItemCard title={T.trendSourcesTitle} items={view.sources} on={on} onToggle={toggle} onToggleAll={toggleAll}
            format={fmtNum} />
        </div>
      ) : null}
    </>
  );
}
```

### 8. 새 파일 `PD/TrendPanel.css` — 그대로 만든다

```css
.ptrend,
.ptrend-card {
  min-width: 0;
  background: var(--admin-card);
  border: 1px solid var(--admin-border, #e2e8f0);
  border-radius: 14px;
  padding: 16px;
}

.ptrend {
  margin-bottom: 16px;
}

.ptrend-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}

.ptrend-title {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: var(--admin-text-main);
}

.ptrend-range,
.ptrend-hint,
.ptrend-note,
.ptrend-state,
.ptrend-card-count,
.ptrend-desc {
  font-size: 12px;
  color: var(--admin-text-muted, #64748b);
}

.ptrend-range {
  margin: 4px 0 0;
}

.ptrend-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.ptrend-periods {
  display: inline-flex;
  gap: 4px;
}

.ptrend-period {
  min-height: 36px;
  min-width: 44px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid var(--admin-border, #e2e8f0);
  background: transparent;
  color: var(--admin-text-main);
  font-size: 13px;
  cursor: pointer;
}

.ptrend-period[aria-pressed="true"] {
  background: var(--admin-accent, #2563eb);
  border-color: var(--admin-accent, #2563eb);
  color: var(--admin-on-accent, #ffffff);
}

.ptrend-period:focus-visible,
.ptrend input:focus-visible,
.ptrend-card input:focus-visible {
  outline: 2px solid var(--admin-accent, #2563eb);
  outline-offset: 2px;
}

.ptrend-compare {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--admin-text-main);
  cursor: pointer;
}

.ptrend input[type="checkbox"],
.ptrend-card input[type="checkbox"] {
  width: 18px;
  height: 18px;
  accent-color: var(--admin-accent, #2563eb);
}

.ptrend-rangebar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 8px 0;
}

.ptrend-rangebar input[type="date"] {
  min-height: 36px;
  padding: 0 8px;
  border-radius: 8px;
  border: 1px solid var(--admin-border, #e2e8f0);
  background: var(--admin-card);
  color: var(--admin-text-main);
}

.ptrend-error {
  font-size: 12px;
  color: var(--admin-danger-text, #b91c1c);
}

.ptrend-state {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 280px;
  margin: 0;
}

.ptrend-chart {
  position: relative;
  width: 100%;
  height: 280px;
}

.ptrend-chart svg {
  display: block;
}

.ptrend-grid {
  stroke: var(--admin-border, #e2e8f0);
  stroke-width: 1;
}

.ptrend-guide {
  stroke: var(--admin-text-muted, #64748b);
  stroke-width: 1;
  stroke-dasharray: 3 3;
}

.ptrend-axis {
  fill: var(--admin-text-muted, #64748b);
  font-size: 11px;
}

.ptrend-tip {
  position: absolute;
  top: 8px;
  transform: translateX(-50%);
  pointer-events: none;
  z-index: 2;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--admin-border, #e2e8f0);
  background: var(--admin-card);
  color: var(--admin-text-main);
  font-size: 12px;
  white-space: nowrap;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.12);
}

.ptrend-tip-label {
  font-weight: 700;
  margin-bottom: 4px;
}

.ptrend-tip-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.ptrend-tip-prev {
  color: var(--admin-text-muted, #64748b);
}

.ptrend-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex: none;
}

.ptrend-note {
  margin: 8px 0 0;
}

.ptrend-cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}

.ptrend-card-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
  cursor: pointer;
}

.ptrend-card-title {
  font-size: 14px;
  font-weight: 700;
  color: var(--admin-text-main);
}

.ptrend-card-count {
  margin-left: auto;
}

.ptrend-item {
  display: grid;
  grid-template-columns: auto 10px minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding: 8px 0;
  border-top: 1px solid var(--admin-border, #e2e8f0);
  cursor: pointer;
}

.ptrend-item[aria-disabled="true"] {
  opacity: 0.55;
  cursor: default;
}

.ptrend-item-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.ptrend-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--admin-text-main);
}

.ptrend-total {
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--admin-text-main);
  white-space: nowrap;
}

@media (max-width: 900px) {
  .ptrend-cards {
    grid-template-columns: minmax(0, 1fr);
  }
}
```

### 9. `PD/DashboardSections.tsx` — 옛 카드 지우기

9-1. :5 줄 `const fmtNum = (n: number) => new Intl.NumberFormat("ko-KR").format(n);` 을 지운다(이 파일에서 FunnelCard·SourcesCard 만 썼다).
9-2. WaitingList 끝 `}`(:76) 다음 빈 줄부터 파일 끝까지(:77-164, `export interface FunnelData {` · `export function FunnelCard` · `export function SourcesCard` 전부)를 지운다. 파일은 WaitingList 의 닫는 `}` 와 줄바꿈 하나로 끝난다. `waitedLabel`·`WaitingList`·`kstFollowUpFmt`·`STEP_LABELS` 등 위쪽은 그대로.

### 10. `client/src/pages/AdminPartnerDashboard.tsx`

10-1. :11-16 import 를 아래로 바꾼다:

```tsx
import { WaitingList, waitedLabel } from "@/components/admin/partner-dashboard/DashboardSections";
import { TrendPanel } from "@/components/admin/partner-dashboard/TrendPanel";
```

10-2. 줄 `        <FunnelCard funnel={d.funnel30} />` 와 줄 `        <SourcesCard sources={d.sources30} total={d.sourcesTotal} />` 두 줄을 지운다.
10-3. pdash-kpis 를 닫는 `      </div>`(지금 :93) 와 `      <div className="pdash-grid">` 사이에 한 줄 `      <TrendPanel />` 을 넣는다.

### 11. `client/src/pages/AdminPartnerDashboard.test.tsx`

11-1. import 줄 `import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";` 바로 아래에 넣는다:

```tsx
import { addDays, daysBetween, kstTodayYmd, requestRange } from "@/components/admin/partner-dashboard/trendBuckets";
```

11-2. `let mockQueryResult: { … };` 선언(:11-17) 바로 아래에 넣는다:

```tsx
let mockSeriesResult: { data?: unknown; isLoading: boolean; isError: boolean };

function makeSeries(branchOnly = false) {
  const today = kstTodayYmd();
  const req = requestRange("day", today, { from: addDays(today, -13), to: today });
  const n = daysBetween(req.from, req.to) + 1;
  const days = Array.from({ length: n }, (_, i) => addDays(req.from, i));
  const z = () => new Array<number>(n).fill(0);
  return {
    days,
    visit: branchOnly ? null : z(),
    start: branchOnly ? null : z(),
    recv: z(),
    ok: z(),
    sources: [{ label: "인스타그램", counts: z() }],
    truncated: false,
    analyticsTruncated: false,
  };
}
```

11-3. trpc 목(:23-31)의 `dashboardSummary: { useQuery: () => mockQueryResult, },` 바로 아래(같은 `partnerAdmin` 객체 안)에 넣는다:

```tsx
      dashboardSeries: {
        useQuery: () => mockSeriesResult,
      },
```

11-4. `beforeEach` 안 `mockQueryResult = { … };` 할당이 끝나는 `    };` 바로 아래에 넣는다:

```tsx
    mockSeriesResult = { data: makeSeries(), isLoading: false, isError: false };
```

11-5. 시험 3(:113-119)을 아래로 통째로 바꾼다(이름도 바꾼다 — 방문 숫자가 이제 추이 카드에서 보이기 때문):

```tsx
  it("(3) 추이 숫자에 방문이 없으면(지점 권한) '전체 권한에서만 보여요' 가 보인다", () => {
    mockQueryResult.data = makeData({
      funnel30: { visitors: null, applyStarts: null, applySubmits: null, approved: 4 },
    });
    mockSeriesResult = { data: makeSeries(true), isLoading: false, isError: false };
    render(<AdminPartnerDashboard />);
    expect(screen.getAllByText("전체 권한에서만 보여요").length).toBeGreaterThanOrEqual(1);
  });
```

11-6. 시험 6(`(6) truncated true 면 3000건 안내가 보인다`) 블록이 끝나는 `  });` 바로 아래(describe 를 닫는 `});` 위)에 넣는다:

```tsx
  it("(7) '기간' 버튼을 누르면 시작일·종료일 입력이 보인다", () => {
    render(<AdminPartnerDashboard />);
    fireEvent.click(screen.getByRole("button", { name: "기간" }));
    expect(screen.getByLabelText("시작일")).toBeTruthy();
    expect(screen.getByLabelText("종료일")).toBeTruthy();
  });

  it("(8) 지원 흐름 항목 체크를 누르면 꺼진다", () => {
    render(<AdminPartnerDashboard />);
    const box = screen.getByRole("checkbox", { name: /지원서 제출 완료/ }) as HTMLInputElement;
    expect(box.checked).toBe(true);
    fireEvent.click(box);
    expect(box.checked).toBe(false);
  });

  it("(9) 지원 흐름 묶음 체크를 누르면 4개가 모두 켜진다", () => {
    render(<AdminPartnerDashboard />);
    fireEvent.click(screen.getByRole("checkbox", { name: /^지원 흐름/ }));
    const visit = screen.getByRole("checkbox", { name: /지원 페이지 방문/ }) as HTMLInputElement;
    expect(visit.checked).toBe(true);
  });
```

### 12. `client/src/lib/adminHelp/screens/partners.ts` — `/partner-dashboard` 항목만

12-1. tasks 셋째 줄(:10) 글자를 바꾼다:
`      { text: "큰 지원 추이 그래프에서 연·월·주·일·기간을 고르고, 지원 흐름·어디서 왔나 카드의 체크로 그래프에 넣을 항목을 켜고 끕니다. 요일별 접수는 아래 카드로 봅니다." },`
12-2. cautions 첫째 줄(:13) 글자를 바꾼다:
`      { text: "지점 범위 계정은 자기 지점 지원자만 세고, 지원 페이지 방문·지원서 쓰기 시작·준법 경고는 전체 권한에서만 보입니다." },`
12-3. sourceFiles 배열(:17-21)의 `"client/src/components/admin/partner-dashboard/DashboardSideCards.tsx",` 줄 바로 아래에 `      "client/src/components/admin/partner-dashboard/TrendPanel.tsx",` 를 넣는다.
12-4. 5~11 을 모두 마친 **뒤** `cd customer-home && node scripts/admin-help-hash.mjs /partner-dashboard` 를 실행해 나온 12자 해시로 `sourceHash: "a5fce385a0ce",`(:22) 의 값을 바꾼다. `reviewedAt` 은 `"2026-11-22"` 그대로.

### 13. 줄 수 확인 후 verify, 커밋

`wc -l` 로 owns 의 모든 파일이 200줄 이하인지 본다. 프론트매터 `verify` 를 포그라운드로 실행해 exit 0 을 확인한 뒤:

```
git add customer-home/client/src/components/admin/partner-dashboard/trendBuckets.ts customer-home/client/src/components/admin/partner-dashboard/trendBuckets.test.ts customer-home/client/src/components/admin/partner-dashboard/trendItems.ts customer-home/client/src/components/admin/partner-dashboard/TrendLineChart.tsx customer-home/client/src/components/admin/partner-dashboard/TrendItemCards.tsx customer-home/client/src/components/admin/partner-dashboard/TrendPanel.tsx customer-home/client/src/components/admin/partner-dashboard/TrendPanel.css customer-home/client/src/components/admin/partner-dashboard/partnerDashboardTexts.ts customer-home/client/src/components/admin/partner-dashboard/DashboardSections.tsx customer-home/client/src/pages/AdminPartnerDashboard.tsx customer-home/client/src/pages/AdminPartnerDashboard.test.tsx customer-home/client/src/lib/adminHelp/screens/partners.ts
```

git commit -m "feat(partner-dashboard): PDTREND1C 지원 추이 큰 그래프 + 지원 흐름·어디서 왔나 체크 카드"

## 허용

- 위에 적은 자리에 위 코드 글자 그대로 넣기·바꾸기·지우기, 새 파일 7개 만들기.
- tsc 가 위 코드의 타입 오류를 내면 그 파일 안에서 타입 표기만 고친다(동작·조건·숫자는 그대로).
- verify 가 실패하면 owns 안 파일만 고쳐 다시 돌린다(같은 게이트 연속 3회 실패면 멈추고 보고).

## 금지

- 시험 단언을 지우거나 기대값을 바꾸지 않는다. 시험 이름은 11-5 의 시험 3 만 바꾼다. `it.skip`·`it.only` 금지.
- `.tsx` 파일에 한글 글자를 넣지 않는다(`scripts/check-i18n.mjs` 기준 2081 초과 금지). 기준 숫자(`scripts/harness/baseline.json` 등)를 고치지 않는다.
- `DashboardSideCards.tsx` 가 쓰는 `countUnit`·`allScopeOnly` 키를 지우지 않는다(`DashboardSideCards.tsx:69` 금지 대상 아님 — 읽기만).
- 서버 파일(`server/**`, `shared/**`), `scripts/check-admin-help.mjs:1`, owns 밖 파일을 고치지 않는다. 고쳐야 할 것 같으면 멈추고 파일:줄과 이유를 적는다.
- 그래프 라이브러리(recharts 등)를 새로 설치하거나 `package.json` 을 고치지 않는다.
- 커밋은 위 `git add` 목록만. `--no-verify` 금지.
