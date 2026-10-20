import { firestore } from "../_core/firestore.js";
import { getPool, withRead } from "../_core/db/index.js";
import { ENV } from "../_core/env.js";
import { ymdKst } from "../../shared/kst.js";

export interface DailyVisitorsResult {
  visitors: number;
  capped: boolean;
  source: "sql" | "rest" | "firestore";
  status: "ok" | "error";
  reason?: "env_missing" | "tls" | "timeout" | "auth" | "unknown";
}

export function classifyVisitorError(err: unknown): "env_missing" | "tls" | "timeout" | "auth" | "unknown" {
  if (!err) return "unknown";
  const str = String((err as any)?.message || err).toLowerCase();
  const code = String((err as any)?.code || "").toLowerCase();
  const name = String((err as any)?.name || "").toLowerCase();

  if (str.includes("supabase_db_url") || str.includes("env_missing") || code === "db_err_unavailable") return "env_missing";
  if (str.includes("timeout") || str.includes("timed out") || str.includes("etimedout") || name === "timeouterror" || name === "aborterror" || code === "etimedout" || code === "57014") return "timeout";
  if (str.includes("401") || str.includes("403") || str.includes("password") || str.includes("auth") || str.includes("credential") || str.includes("permission denied") || code === "28p01" || code === "28000") return "auth";
  if (str.includes("tls") || str.includes("ssl") || str.includes("cert") || code.includes("cert") || str.includes("self-signed")) return "tls";
  return "unknown";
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
  let lastError: unknown = null;

  if (ENV.supabaseDbUrl) {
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
    } catch (sqlErr) {
      lastError = sqlErr;
    }
  } else {
    lastError = new Error("SUPABASE_DB_URL is not set");
  }

  const sids = new Set<string>();
  let capped = false;
  const pageSize = 5000;
  let page = 0;

  if (ENV.supabaseUrl && ENV.supabaseServiceRoleKey) {
    let restSuccess = true;
    let restErr: unknown = null;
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
        if (!resp.ok) { restSuccess = false; restErr = new Error(`HTTP ${resp.status}`); break; }
        const rows: Array<{ sid?: string }> = await resp.json();
        if (!Array.isArray(rows)) { restSuccess = false; restErr = new Error("Invalid response"); break; }
        if (rows.length === 0) break;
        for (const row of rows) {
          if (row?.sid) sids.add(row.sid);
        }
        if (rows.length < pageSize) break;
        page++;
      } catch (err) {
        restSuccess = false;
        restErr = err;
        break;
      }
    }
    if (restSuccess) {
      return { visitors: sids.size, capped, source: "rest", status: "ok" };
    }
    const reason = classifyVisitorError(restErr || lastError);
    return { visitors: sids.size, capped: true, source: "rest", status: "error", reason };
  }

  const reason = (!ENV.supabaseDbUrl && (!ENV.supabaseUrl || !ENV.supabaseServiceRoleKey))
    ? "env_missing"
    : classifyVisitorError(lastError);
  return { visitors: 0, capped: false, source: "rest", status: "error", reason };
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

  const snaps = await Promise.all(
    checkDates.map((d) => firestore.collection("dailyStats").doc(d).get())
  );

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
  maxDays = 7,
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
