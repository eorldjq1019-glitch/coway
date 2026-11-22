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
