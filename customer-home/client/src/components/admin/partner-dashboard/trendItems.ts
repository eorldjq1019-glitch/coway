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
