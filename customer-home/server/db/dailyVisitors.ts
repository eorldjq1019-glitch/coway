import { firestore } from "../_core/firestore.js";
import { getPool, withRead } from "../_core/db/index.js";
import { ENV } from "../_core/env.js";
import { ymdKst } from "../../shared/kst.js";

export interface DailyVisitorsResult {
  visitors: number;
  capped: boolean;
  source: "sql" | "rest" | "firestore";
  status: "ok" | "error";
}

export async function countDailyVisitors(
  dateStr: string,
  options?: { app?: string; timeBudgetMs?: number; maxPages?: number }
): Promise<DailyVisitorsResult> {
  const app = options?.app ?? "customer";
  const timeBudgetMs = options?.timeBudgetMs ?? 8000;
  const maxPages = options?.maxPages ?? 40;

  const startOfDay = new Date(`${dateStr}T00:00:00+09:00`).getTime();
  const endOfDay = startOfDay + 86400000;
  const overallStartTime = Date.now();

  // ① 공통 DB 층 (getPool / withRead) 연결 시도
  try {
    const pool = getPool();
    if (pool) {
      return await withRead(async (client) => {
        const remainingBudget = Math.max(1, timeBudgetMs - (Date.now() - overallStartTime));
        await client.query(`SET LOCAL statement_timeout = '${remainingBudget}'`);
        const res = await client.query<{ count: string | number }>(
          "select count(distinct sid) as count from analytics_events where app=$1 and ts >= $2 and ts < $3",
          [app, startOfDay, endOfDay]
        );
        const visitors = Number(res?.rows?.[0]?.count ?? 0);
        return { visitors, capped: false, source: "sql", status: "ok" };
      });
    }
  } catch {
    // DB_ERR_UNAVAILABLE 또는 SQL 연결/쿼리 오류 시 REST fallback
  }

  // ② REST 경로 (5,000건 단위 페이징, 시작 시각은 overallStartTime 기준)
  const sids = new Set<string>();
  let capped = false;
  const pageSize = 5000;
  let page = 0;

  if (ENV.supabaseUrl && ENV.supabaseServiceRoleKey) {
    let restSuccess = true;
    while (true) {
      const elapsed = Date.now() - overallStartTime;
      const remainingMs = timeBudgetMs - elapsed;
      if (remainingMs <= 0 || page >= maxPages) {
        capped = true;
        break;
      }
      const offset = page * pageSize;
      const url = `${ENV.supabaseUrl}/rest/v1/analytics_events?select=sid&app=eq.${encodeURIComponent(app)}&ts=gte.${startOfDay}&ts=lt.${endOfDay}&order=ts.asc&limit=${pageSize}&offset=${offset}`;
      try {
        const signal = AbortSignal.timeout(Math.max(1, remainingMs));
        const resp = await fetch(url, {
          headers: {
            apikey: ENV.supabaseServiceRoleKey,
            Authorization: `Bearer ${ENV.supabaseServiceRoleKey}`,
          },
          signal,
        });
        if (!resp.ok) { restSuccess = false; break; }
        const rows: Array<{ sid?: string }> = await resp.json();
        if (!Array.isArray(rows)) { restSuccess = false; break; }
        if (rows.length === 0) break;
        for (const row of rows) {
          if (row?.sid) sids.add(row.sid);
        }
        if (rows.length < pageSize) break;
        page++;
      } catch {
        restSuccess = false;
        break;
      }
    }
    if (restSuccess) {
      return { visitors: sids.size, capped, source: "rest", status: "ok" };
    }
    return { visitors: sids.size, capped: true, source: "rest", status: "error" };
  }

  return { visitors: 0, capped: false, source: "rest", status: "error" };
}

export async function getMonthVisitorsStatus(
  monthKey: string,
  now: Date = new Date()
): Promise<{
  totalVisitors: number | null;
  status: "ok" | "unknown";
  missingOrCappedDates: string[];
}> {
  const [y, m] = monthKey.split("-").map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const todayKst = ymdKst(now);

  const checkDates: string[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${monthKey}-${String(d).padStart(2, "0")}`;
    if (dateStr >= todayKst) break;
    checkDates.push(dateStr);
  }

  if (checkDates.length === 0) {
    return { totalVisitors: null, status: "ok", missingOrCappedDates: [] };
  }

  const refs = checkDates.map((d) => firestore.collection("dailyStats").doc(d));
  const snaps = await firestore.getAll(...refs);

  let totalVisitors = 0;
  let hasAnyData = false;
  const missingOrCappedDates: string[] = [];

  for (let i = 0; i < checkDates.length; i++) {
    const snap = snaps[i];
    const dateStr = checkDates[i];
    const data = snap?.exists ? snap.data() : null;
    const visitors = data?.uniqueVisitors;
    const isCapped = Boolean(data?.uniqueVisitorsCapped ?? data?.visitorsCapped);
    const isError = data?.visitorsStatus === "error";

    if (typeof visitors === "number" && !isCapped && !isError) {
      totalVisitors += visitors;
      hasAnyData = true;
    }
    if (typeof visitors !== "number" || isCapped || isError) {
      missingOrCappedDates.push(dateStr);
    }
  }

  const status: "ok" | "unknown" = missingOrCappedDates.length > 0 ? "unknown" : "ok";
  return {
    totalVisitors: missingOrCappedDates.length > 0 ? null : (hasAnyData ? totalVisitors : 0),
    status,
    missingOrCappedDates,
  };
}

export async function backfillDailyVisitors(
  monthKey: string,
  maxDays = 2,
  now: Date = new Date()
): Promise<string[]> {
  const { missingOrCappedDates } = await getMonthVisitorsStatus(monthKey, now);
  const targetDates = missingOrCappedDates.slice(0, maxDays);
  if (targetDates.length > 0) {
    const { runDailyAggregation } = await import("./dailyAggregation.js");
    for (const dateStr of targetDates) {
      await runDailyAggregation(dateStr);
    }
  }
  return targetDates;
}
