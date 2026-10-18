import { firestore } from "../_core/firestore.js";
import { getPool, withRead } from "../_core/db/index.js";
import { ENV } from "../_core/env.js";
import { ymdKst } from "../../shared/kst.js";

export interface DailyVisitorsResult {
  visitors: number;
  capped: boolean;
  source: "sql" | "rest" | "firestore";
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

  // ① 공통 DB 층 (getPool / withRead) 연결 시도
  try {
    const pool = getPool();
    if (pool) {
      return await withRead(async (client) => {
        await client.query("SET LOCAL statement_timeout = '8000'");
        const res = await client.query<{ count: string | number }>(
          "select count(distinct sid) as count from analytics_events where app=$1 and ts >= $2 and ts < $3",
          [app, startOfDay, endOfDay]
        );
        const visitors = Number(res?.rows?.[0]?.count ?? 0);
        return { visitors, capped: false, source: "sql" };
      });
    }
  } catch {
    // DB_ERR_UNAVAILABLE (code 14) 또는 SQL 연결 미지원 시 REST/Firestore fallback
  }

  // ② REST 경로 (5,000건 단위 페이징, 8초 시간예산 및 40쪽 상한)
  const startTime = Date.now();
  const sids = new Set<string>();
  let capped = false;
  const pageSize = 5000;
  let page = 0;

  if (ENV.supabaseUrl && ENV.supabaseServiceRoleKey) {
    while (true) {
      if (Date.now() - startTime >= timeBudgetMs || page >= maxPages) {
        capped = true;
        break;
      }
      const offset = page * pageSize;
      const url = `${ENV.supabaseUrl}/rest/v1/analytics_events?select=sid&app=eq.${encodeURIComponent(app)}&ts=gte.${startOfDay}&ts=lt.${endOfDay}&order=ts.asc&limit=${pageSize}&offset=${offset}`;
      try {
        const resp = await fetch(url, {
          headers: {
            apikey: ENV.supabaseServiceRoleKey,
            Authorization: `Bearer ${ENV.supabaseServiceRoleKey}`,
          },
        });
        if (!resp.ok) break;
        const rows: Array<{ sid?: string }> = await resp.json();
        if (!Array.isArray(rows) || rows.length === 0) break;
        for (const row of rows) {
          if (row?.sid) sids.add(row.sid);
        }
        if (rows.length < pageSize) break;
        page++;
        if (Date.now() - startTime >= timeBudgetMs) {
          capped = true;
          break;
        }
      } catch {
        break;
      }
    }
    return { visitors: sids.size, capped, source: "rest" };
  }

  // ③ Firestore fallback
  try {
    const snap = await firestore
      .collection("analytics_events")
      .where("app", "==", app)
      .where("ts", ">=", startOfDay)
      .where("ts", "<", endOfDay)
      .limit(pageSize)
      .get();
    for (const doc of snap.docs || []) {
      const sid = doc.data()?.sid;
      if (sid) sids.add(String(sid));
    }
  } catch {
    // fallback empty
  }
  return { visitors: sids.size, capped, source: "firestore" };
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

    if (typeof visitors === "number") {
      totalVisitors += visitors;
      hasAnyData = true;
    }
    if (typeof visitors !== "number" || isCapped) {
      missingOrCappedDates.push(dateStr);
    }
  }

  const status: "ok" | "unknown" = missingOrCappedDates.length > 0 ? "unknown" : "ok";
  return {
    totalVisitors: hasAnyData ? totalVisitors : null,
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
