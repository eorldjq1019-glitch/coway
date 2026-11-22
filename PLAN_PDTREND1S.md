---
intent: PDTREND1S — 장팀장렌탈 현황의 큰 추이 그래프(시안 7, 사장님 11-22 "묶어서 개발")에 쓸 날짜별 숫자 기능을 서버에 만들고, 숫자 출처 오류 2건(insta 링크가 인스타그램으로 안 묶임, 접수를 방문 기록에서 세서 승인 41 > 접수 13)을 고친다
risk: medium
owns:
  - "customer-home/server/db/partnerDashboardCalc.ts"
  - "customer-home/server/db/partnerDashboardCalc.test.ts"
  - "customer-home/server/db/partnerDashboard.ts"
  - "customer-home/server/db/partnerDashboard.test.ts"
  - "customer-home/server/db/partnerApplicants.ts"
  - "customer-home/server/db/partnerDashboardSeries.ts"
  - "customer-home/server/db/partnerDashboardSeries.test.ts"
  - "customer-home/server/procedures/partnerDashboard.ts"
  - "customer-home/server/_core/partnerFlagGate.ts"
  - "customer-home/shared/menuProcedureMap.ts"
tests_checked: "클로드가 11-22 레인 HEAD 14d9a5e 에서 확인: classifySource(partnerDashboardCalc.ts:40) 호출부는 같은 파일 summarizeApplicants(:135) 하나와 새 partnerDashboardSeries.ts. loadPartnerDashboard 호출부는 procedures/partnerDashboard.ts:9 하나. 프로시저 등록부는 shared/menuProcedureMap.ts:97(menuProcedureMap.test.ts·menuGate.test.ts·rp4.menuExpand.test.ts 가 검사)과 server/_core/partnerFlagGate.ts:15(partnerFlagGate.test.ts 2번이 파트너 라우터의 모든 프로시저가 목록에 있는지 검사). scripts/check-rbac-parity.mjs:26 은 화면의 대표 프로시저만 보므로 새 프로시저를 넣지 않는다. partnerDashboard.test.ts:90 이 applySubmits 5(방문 기록 값)를 고정하므로 지원서 문서 수 1 로 바뀐다(픽스처 c1 createdAt NOW-1000 이 30일 안 1건)."
owns_source: "클로드가 11-22 레인 HEAD 14d9a5e 에서 직접 읽음: partnerDashboardCalc.ts(:46 `    if (low.includes(\"instagram\") || low === \"ig\" || low.startsWith(\"ig_\")) return \"인스타그램\";`), partnerDashboard.ts(:1-14 import 들, :16 `export async function loadPartnerDashboard(scope: BranchScope, nowMs = Date.now()) {`, :17-58 지원서 읽기, :104-106 let visitors/applyStarts/applySubmits, :116 applySubmits = analytics…, :120 applySubmits = null, :172-177 funnel30), partnerDashboard.test.ts(:2 import, :50-63 beforeEach, :90 funnel30 단언, :119 visitors null 단언), procedures/partnerDashboard.ts(11줄 전체), partnerFlagGate.ts(:15 끝 `\"partnerAdmin.dashboardSummary\",`), menuProcedureMap.ts(:97 `  \"partnerAdmin.dashboardSummary\": [\"partnerDashboard\"],`), readCache.ts(:12 cachedRead, :35 clearAllReadCache), analyticsEvents.ts(:97 getAnalyticsEventsWithMeta, 이벤트 필드 sid·ts·type·name)"
verify: cd customer-home && npx tsc --noEmit && npx vitest run server/db/partnerDashboardCalc.test.ts server/db/partnerDashboard.test.ts && npx vitest run server/db/partnerDashboardSeries.test.ts server/_core/partnerFlagGate.test.ts && npx vitest run server/_core/menuProcedureMap.test.ts server/_core/menuGate.test.ts && npx vitest run server/rp4.menuExpand.test.ts server/admin.approval.test.ts && npx vitest run server/authMe.test.ts server/db/roleMenuPerms.test.ts && npx vitest run shared/roleMenuPerms.test.ts
attempt: 1
prior_failure:
  - none
open:
  - none
---

# PDTREND1S — 현황 추이 그래프용 날짜별 숫자 + 숫자 출처 수정

작업 폴더: 레인 루트 `A:/lanes/coway-pdtrend1`. 경로는 `customer-home/` 기준. BOM 없는 UTF-8. 아래 자리만 바꾼다. 화면(client) 파일은 이 계약에서 건드리지 않는다(다음 계약 PDTREND1C).

## 할 일

### 1. 실패하는 시험 먼저 — `server/db/partnerDashboardCalc.test.ts`

`classifySource 는 utmSource 와 referralCode 를 규칙대로 분류한다` 시험 안, 줄 `    expect(classifySource("instagram_ad", null)).toBe("인스타그램");` 바로 아래에 두 줄을 넣는다:

```ts
    expect(classifySource("insta", null)).toBe("인스타그램");
    expect(classifySource("Insta_story", null)).toBe("인스타그램");
```

### 2. `server/db/partnerDashboardCalc.ts` classifySource

줄 `    if (low.includes("instagram") || low === "ig" || low.startsWith("ig_")) return "인스타그램";` 를 아래로 바꾼다:

```ts
    if (low.includes("insta") || low === "ig" || low.startsWith("ig_")) return "인스타그램";
```

### 3. 새 파일 `server/db/partnerApplicants.ts` — 아래 내용 그대로

`partnerDashboard.ts` 의 지원서 읽기(:17-56)를 그대로 옮긴 것이다. 조회 조건·limit 3000·isPurged 제외는 한 글자도 바꾸지 않는다.

```ts
import type { BranchScope } from "../../shared/branchScope.js";
import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS } from "./collections.js";
import { isPartnerApplication } from "../leadSourceMatch.js";
import { cachedRead } from "./readCache.js";
import type { ApplicantRow } from "./partnerDashboardCalc.js";
import { APPLICANT_STATUSES, toApplicantRow } from "./partnerDashboardRows.js";

export function dashboardScopeKey(scope: BranchScope): string {
  return scope.kind === "all" ? "all" : `only:${[...scope.ids].sort().join(",")}`;
}

export async function loadApplicantRows(scope: BranchScope): Promise<{ rows: ApplicantRow[]; truncated: boolean }> {
  const applicantMap = new Map<string, ApplicantRow>();
  let truncated = false;

  if (scope.kind === "all") {
    const snap = await firestore
      .collection(CONSULTATIONS)
      .where("partnerApprovalStatus", "in", ["pending", "approved", "rejected"])
      .limit(3000)
      .get();
    if (snap.size >= 3000) truncated = true;
    for (const doc of snap.docs) {
      const data = doc.data() as Record<string, unknown>;
      if (isPartnerApplication(data) && !data.isPurged) {
        applicantMap.set(doc.id, toApplicantRow(doc.id, data));
      }
    }
  } else if (scope.ids.length > 0) {
    const chunks: string[][] = [];
    for (let i = 0; i < scope.ids.length; i += 10) {
      chunks.push(scope.ids.slice(i, i + 10));
    }
    const snaps = await Promise.all(
      chunks.map((chunk) =>
        firestore.collection(CONSULTATIONS).where("branchId", "in", chunk).limit(3000).get(),
      ),
    );
    for (const snap of snaps) {
      if (snap.size >= 3000) truncated = true;
      for (const doc of snap.docs) {
        const data = doc.data() as Record<string, unknown>;
        if (
          typeof data.partnerApprovalStatus === "string" &&
          APPLICANT_STATUSES.has(data.partnerApprovalStatus) &&
          isPartnerApplication(data) &&
          !data.isPurged
        ) {
          applicantMap.set(doc.id, toApplicantRow(doc.id, data));
        }
      }
    }
  }

  return { rows: Array.from(applicantMap.values()), truncated };
}

// 현황 요약과 추이 그래프가 1분 안에 같은 지원서를 두 번 읽지 않게 한다(읽기 예산).
export function loadApplicantRowsCached(scope: BranchScope) {
  return cachedRead(`partnerDashboard:applicants:${dashboardScopeKey(scope)}`, 60_000, () => loadApplicantRows(scope));
}
```

### 4. `server/db/partnerDashboard.ts`

4-1. :1-14 의 import 14줄을 아래 6줄로 바꾼다:

```ts
import type { BranchScope } from "../../shared/branchScope.js";
import { firestore } from "../_core/firestore.js";
import { Timestamp } from "firebase-admin/firestore";
import { loadAnalyticsSummary } from "./analyticsSummary.js";
import { DAY_MS, kstMonthStart, summarizeApplicants, toMs } from "./partnerDashboardCalc.js";
import { loadApplicantRowsCached } from "./partnerApplicants.js";
```

4-2. `export async function loadPartnerDashboard(scope: BranchScope, nowMs = Date.now()) {` 바로 아래부터 `  const summary = summarizeApplicants(Array.from(applicantMap.values()), nowMs);` 줄까지(:17-60)를 아래 4줄로 바꾼다:

```ts
  const { rows, truncated } = await loadApplicantRowsCached(scope);
  const applicantIds = new Set(rows.map((r) => r.id));
  const scopeIdSet = scope.kind === "only" ? new Set(scope.ids) : null;
  const summary = summarizeApplicants(rows, nowMs);
```

4-3. 접수 수를 지원서 문서에서 센다(승인 수와 같은 출처, 최근 30일 접수 = summary.sourcesTotal):
- 줄 `  let applySubmits: number | null = null;` 를 지운다.
- 줄 `      applySubmits = analytics.funnel.find((f) => f.stage === "apply_submit")?.count ?? 0;` 를 지운다.
- catch 안 줄 `      applySubmits = null;` 를 지운다.
- return 의 `funnel30` 안 줄 `      applySubmits,` 를 `      applySubmits: summary.sourcesTotal,` 로 바꾼다.

나머지(서류·코드·방문 기록·콘텐츠·캠페인·준법·return 의 다른 필드)는 그대로 둔다.

### 5. `server/db/partnerDashboard.test.ts`

5-1. 줄 `import { loadPartnerDashboard } from "./partnerDashboard.js";` 바로 아래에 `import { clearAllReadCache } from "./readCache.js";` 를 넣는다.
5-2. `beforeEach(() => {` 바로 아래 첫 줄로 `    clearAllReadCache();` 를 넣는다.
5-3. 줄 `    expect(res.funnel30).toEqual({ visitors: 40, applyStarts: 12, applySubmits: 5, approved: 0 });` 를 아래로 바꾼다(접수는 이제 30일 안 지원서 문서 수 — 픽스처 c1 1건):

```ts
    expect(res.funnel30).toEqual({ visitors: 40, applyStarts: 12, applySubmits: 1, approved: 0 });
```

5-4. `only 범위에서 ids 11개면 …` 시험의 줄 `    expect(res.funnel30.visitors).toBeNull();` 바로 아래에 `    expect(res.funnel30.applySubmits).toBe(1);` 를 넣는다.

### 6. 새 파일 `server/db/partnerDashboardSeries.ts` — 아래 내용 그대로

```ts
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

export function kstYmd(ms: number): string {
  return new Date(ms + KST_OFFSET_MS).toISOString().slice(0, 10);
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
```

### 7. 새 파일 `server/db/partnerDashboardSeries.test.ts` — 아래 내용 그대로

```ts
import { describe, expect, it } from "vitest";
import type { ApplicantRow } from "./partnerDashboardCalc.js";
import { BASE_SOURCE_LABELS, SERIES_MAX_DAYS, buildSeries, kstYmd, parseSeriesRange } from "./partnerDashboardSeries.js";

const KST = 9 * 3600_000;
const DAY = 86_400_000;
const kstMs = (ymd: string, hour = 12) => Date.parse(`${ymd}T00:00:00Z`) - KST + hour * 3600_000;
const row = (id: string, ymd: string, extra: Partial<ApplicantRow> = {}): ApplicantRow => ({
  id,
  createdAtMs: kstMs(ymd),
  partnerApprovalStatus: "pending",
  ...extra,
});

describe("parseSeriesRange", () => {
  it("KST 날짜 두 개를 시작일 0시와 날 수로 바꾼다", () => {
    const r = parseSeriesRange("2026-11-01", "2026-11-03");
    expect(r).toEqual({ fromMs: Date.parse("2026-11-01T00:00:00Z") - KST, dayCount: 3 });
    expect(parseSeriesRange("2026-11-03", "2026-11-03")?.dayCount).toBe(1);
  });

  it("형식·순서·없는 날짜·최대 길이를 어기면 null", () => {
    expect(parseSeriesRange("2026-11-3", "2026-11-05")).toBeNull();
    expect(parseSeriesRange("2026-11-05", "2026-11-01")).toBeNull();
    expect(parseSeriesRange("2026-02-30", "2026-03-01")).toBeNull();
    expect(parseSeriesRange("2023-01-01", "2026-12-31")?.dayCount).toBe(SERIES_MAX_DAYS);
    expect(parseSeriesRange("2022-12-31", "2026-12-31")).toBeNull();
  });
});

describe("buildSeries", () => {
  const range = parseSeriesRange("2026-11-01", "2026-11-03");
  if (!range) throw new Error("range");

  it("지원서는 접수일(KST) 칸에 세고, 승인은 그날 접수 중 승인된 수다", () => {
    const rows = [
      row("a", "2026-11-01"),
      row("b", "2026-11-01", { partnerApprovalStatus: "approved" }),
      row("c", "2026-11-03", { partnerApprovalStatus: "rejected" }),
      row("old", "2026-10-31"),
      { id: "nodate", createdAtMs: null },
    ];
    const s = buildSeries(rows, null, range);
    expect(s.days).toEqual(["2026-11-01", "2026-11-02", "2026-11-03"]);
    expect(s.recv).toEqual([2, 0, 1]);
    expect(s.ok).toEqual([1, 0, 0]);
    expect(s.visit).toBeNull();
    expect(s.start).toBeNull();
  });

  it("KST 자정 경계: UTC 15시는 다음 날 칸이다", () => {
    const rows = [{ id: "x", createdAtMs: Date.parse("2026-11-01T15:00:00Z"), partnerApprovalStatus: "pending" }];
    expect(buildSeries(rows, null, range).recv).toEqual([0, 1, 0]);
    expect(kstYmd(Date.parse("2026-11-01T14:59:59Z"))).toBe("2026-11-01");
  });

  it("어디서 왔나: 기본 3개는 0이어도 늘 있고 insta 는 인스타그램으로 묶인다", () => {
    const rows = [row("a", "2026-11-02", { utmSource: "insta" }), row("b", "2026-11-02", { utmSource: "naver" })];
    const s = buildSeries(rows, null, range);
    expect(s.sources.map((x) => x.label)).toEqual([...BASE_SOURCE_LABELS, "네이버"]);
    expect(s.sources[0].counts).toEqual([0, 1, 0]);
    expect(s.sources[1].counts).toEqual([0, 0, 0]);
    expect(s.sources[3].counts).toEqual([0, 1, 0]);
  });

  it("기본 3개 밖 경로가 6개 이상이면 많은 순 5개 + 기타로 묶는다", () => {
    const utms = ["s1", "s1", "s1", "s2", "s2", "s3", "s4", "s5", "s6", "s7"];
    const rows = utms.map((u, i) => row(`r${i}`, "2026-11-01", { utmSource: u }));
    const s = buildSeries(rows, null, range);
    expect(s.sources).toHaveLength(BASE_SOURCE_LABELS.length + 6);
    expect(s.sources[3]).toEqual({ label: "s1", counts: [3, 0, 0] });
    expect(s.sources[8]).toEqual({ label: "기타", counts: [2, 0, 0] });
  });

  it("방문은 그날 고유 sid 수, 쓰기 시작은 apply_start 를 보낸 고유 sid 수", () => {
    const t = kstMs("2026-11-02");
    const events = [
      { sid: "s1", ts: t, type: "page_view", name: "page_view" },
      { sid: "s1", ts: t + 1000, type: "page_view", name: "page_view" },
      { sid: "s2", ts: t, type: "event", name: "apply_start" },
      { sid: "s2", ts: t + 5, type: "apply_start", name: "x" },
      { sid: "s3", ts: kstMs("2026-11-03"), type: "page_view", name: "page_view" },
      { sid: "s9", ts: t + 3 * DAY, type: "page_view", name: "page_view" },
    ];
    const s = buildSeries([], events, range);
    expect(s.visit).toEqual([0, 2, 1]);
    expect(s.start).toEqual([0, 1, 0]);
  });
});
```

### 8. `server/procedures/partnerDashboard.ts` — 파일 전체를 아래로 바꾼다

기존 `dashboardSummary` 의 캐시 키는 `partnerDashboard:all` / `partnerDashboard:only:<정렬된 ids>` 그대로다(dashboardScopeKey 가 같은 글자를 만든다).

```ts
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { branchScopedProcedure } from "../_core/trpc.js";
import { cachedRead } from "../db/readCache.js";
import { loadPartnerDashboard } from "../db/partnerDashboard.js";
import { dashboardScopeKey } from "../db/partnerApplicants.js";
import { loadPartnerDashboardSeries, parseSeriesRange } from "../db/partnerDashboardSeries.js";

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const partnerDashboardProcedures = {
  dashboardSummary: branchScopedProcedure.query(({ ctx }) => {
    const scope = ctx.branchScope;
    return cachedRead(`partnerDashboard:${dashboardScopeKey(scope)}`, 60_000, () => loadPartnerDashboard(scope));
  }),
  dashboardSeries: branchScopedProcedure.input(z.object({ from: ymd, to: ymd })).query(({ ctx, input }) => {
    const range = parseSeriesRange(input.from, input.to);
    if (!range) throw new TRPCError({ code: "BAD_REQUEST", message: "SERIES_RANGE_INVALID" });
    const scope = ctx.branchScope;
    const key = `partnerDashboard:series:${dashboardScopeKey(scope)}:${input.from}:${input.to}`;
    return cachedRead(key, 60_000, () => loadPartnerDashboardSeries(scope, range));
  }),
};
```

### 9. 프로시저 등록 두 곳

- `shared/menuProcedureMap.ts`: 줄 `  "partnerAdmin.dashboardSummary": ["partnerDashboard"],` 바로 아래에 `  "partnerAdmin.dashboardSeries": ["partnerDashboard"],` 를 넣는다.
- `server/_core/partnerFlagGate.ts`: :15 줄 끝 `"partnerAdmin.dashboardSummary",` 를 `"partnerAdmin.dashboardSummary", "partnerAdmin.dashboardSeries",` 로 바꾼다.

### 10. verify 를 포그라운드로 돌려 exit 0 을 확인한 뒤 커밋한다

```
git add customer-home/server/db/partnerDashboardCalc.ts customer-home/server/db/partnerDashboardCalc.test.ts customer-home/server/db/partnerDashboard.ts customer-home/server/db/partnerDashboard.test.ts customer-home/server/db/partnerApplicants.ts customer-home/server/db/partnerDashboardSeries.ts customer-home/server/db/partnerDashboardSeries.test.ts customer-home/server/procedures/partnerDashboard.ts customer-home/server/_core/partnerFlagGate.ts customer-home/shared/menuProcedureMap.ts
```

git commit -m "feat(partner-dashboard): PDTREND1S 날짜별 추이 숫자 dashboardSeries + insta 묶기 + 접수는 지원서 문서 기준"

## 허용

- 위에 적은 자리의 글자 그대로 넣기·바꾸기·지우기.
- verify 가 실패하면 owns 안 파일만 고쳐 다시 돌린다(같은 게이트 연속 3회 실패면 멈추고 보고).

## 금지

- 시험의 다른 단언을 지우거나 기대값을 위 5-3 밖에서 바꾸지 않는다. 시험 이름을 바꾸지 않는다.
- 지원서 조회 조건(where·limit 3000·isPurged·isPartnerApplication)을 바꾸지 않는다.
- `dashboardSeries` 를 `publicProcedure` 나 인증 없는 프로시저로 만들지 않는다(반드시 `branchScopedProcedure`).
- `scripts/check-rbac-parity.mjs:26`·화면(client) 파일·owns 밖 파일을 고치지 않는다. 고쳐야 할 것 같으면 멈추고 파일:줄과 이유를 적는다.
- 커밋은 위 `git add` 목록만. `--no-verify` 금지.
