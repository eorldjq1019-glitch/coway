import { firestore } from "../_core/firestore.js";
import { getPool, withRead } from "../_core/db/index.js";
import { monthKeyKst } from "../../shared/kst.js";
import { getMonthVisitorsStatus } from "../db/dailyVisitors.js";

export type CapacityMetricKey = "vercel_spend" | "supabase_db_size" | "supabase_connections" | "monthly_visitors";
export type CapacityMetricStatus = "ok" | "warn" | "critical" | "unknown";

export interface CapacityMetric {
  key: CapacityMetricKey;
  used: number;
  limit: number;
  percent: number;
  unit: string;
  source: string;
  measuredAt: string;
  status: CapacityMetricStatus;
  metadata?: Record<string, unknown>;
}

export interface CapacityLimits {
  warnPercent: number;
  criticalPercent: number;
  supabaseDbSizeBytes: number;
  monthlyVisitorsLimit: number;
  firestoreDailyReadsLimit: number;
  capacityAlertPhone?: string;
}

export const DEFAULT_CAPACITY_LIMITS: CapacityLimits = {
  warnPercent: 75,
  criticalPercent: 90,
  supabaseDbSizeBytes: 8 * 1024 * 1024 * 1024,
  monthlyVisitorsLimit: 300000,
  firestoreDailyReadsLimit: 300000,
};

export async function getCapacityLimits(): Promise<CapacityLimits> {
  try {
    const snap = await firestore.collection("systemConfigs").doc("capacityLimits").get();
    if (snap?.exists) {
      const d = snap.data();
      const num = (v: any, def: number) => typeof v === "number" ? v : def;
      return {
        warnPercent: num(d?.warnPercent, DEFAULT_CAPACITY_LIMITS.warnPercent),
        criticalPercent: num(d?.criticalPercent, DEFAULT_CAPACITY_LIMITS.criticalPercent),
        supabaseDbSizeBytes: num(d?.supabaseDbSizeBytes, DEFAULT_CAPACITY_LIMITS.supabaseDbSizeBytes),
        monthlyVisitorsLimit: num(d?.monthlyVisitorsLimit, DEFAULT_CAPACITY_LIMITS.monthlyVisitorsLimit),
        firestoreDailyReadsLimit: num(d?.firestoreDailyReadsLimit, DEFAULT_CAPACITY_LIMITS.firestoreDailyReadsLimit),
        capacityAlertPhone: typeof d?.capacityAlertPhone === "string" ? d.capacityAlertPhone : undefined,
      };
    }
  } catch { /* fallback */ }
  return { ...DEFAULT_CAPACITY_LIMITS };
}

export function evaluateThresholdStatus(percent: number, warnPercent: number, criticalPercent: number): CapacityMetricStatus {
  if (percent >= criticalPercent) return "critical";
  if (percent >= warnPercent) return "warn";
  return "ok";
}

export async function collectVercelSpendMetric(limits: CapacityLimits, measuredAt: string): Promise<CapacityMetric> {
  try {
    const snap = await firestore.collection("capacityState").doc("vercel_spend").get();
    if (snap?.exists) {
      const d = snap.data();
      const currentSpend = typeof d?.currentSpend === "number" ? d.currentSpend : 0;
      const budgetAmount = typeof d?.budgetAmount === "number" ? d.budgetAmount : 0;
      const percent = budgetAmount > 0 ? Math.round((currentSpend / budgetAmount) * 100) : 0;
      return {
        key: "vercel_spend", used: currentSpend, limit: budgetAmount, percent, unit: "USD",
        source: "vercel_webhook", measuredAt: d?.updatedAt || measuredAt,
        status: budgetAmount > 0 ? evaluateThresholdStatus(percent, limits.warnPercent, limits.criticalPercent) : "unknown",
        metadata: { billingCycleId: d?.billingCycleId },
      };
    }
  } catch { /* fallback */ }
  return { key: "vercel_spend", used: 0, limit: 0, percent: 0, unit: "USD", source: "vercel_webhook", measuredAt, status: "unknown" };
}

export async function collectSupabaseMetrics(limits: CapacityLimits, measuredAt: string): Promise<{ dbSize: CapacityMetric; connections: CapacityMetric }> {
  let dbSize = 0, dbStatus: CapacityMetricStatus = "unknown", connActive = 0, connLimit = 100, connStatus: CapacityMetricStatus = "unknown";
  try {
    const pool = getPool();
    if (pool) {
      const qRes = await withRead(async (client) => {
        const sRes = await client.query<{ size_bytes: string | number }>("select pg_database_size(current_database()) as size_bytes");
        const cRes = await client.query<{ active: number }>("select count(*)::int as active from pg_stat_activity");
        const mRes = await client.query<{ max_conn: number }>("select current_setting('max_connections')::int as max_conn");
        return { size: Number(sRes.rows[0]?.size_bytes ?? 0), active: Number(cRes.rows[0]?.active ?? 0), max: Number(mRes.rows[0]?.max_conn ?? 100) };
      });
      dbSize = qRes.size;
      const sizePct = limits.supabaseDbSizeBytes > 0 ? Math.round((dbSize / limits.supabaseDbSizeBytes) * 100) : 0;
      dbStatus = evaluateThresholdStatus(sizePct, limits.warnPercent, limits.criticalPercent);

      connActive = qRes.active;
      connLimit = qRes.max;
      const connPct = connLimit > 0 ? Math.round((connActive / connLimit) * 100) : 0;
      connStatus = evaluateThresholdStatus(connPct, limits.warnPercent, limits.criticalPercent);
    }
  } catch { /* SUPABASE_DB_URL 미설정 시 unknown 유지 */ }

  const sizePercent = limits.supabaseDbSizeBytes > 0 ? Math.round((dbSize / limits.supabaseDbSizeBytes) * 100) : 0;
  const connPercent = connLimit > 0 ? Math.round((connActive / connLimit) * 100) : 0;
  return {
    dbSize: { key: "supabase_db_size", used: dbSize, limit: limits.supabaseDbSizeBytes, percent: sizePercent, unit: "bytes", source: "supabase", measuredAt, status: dbStatus },
    connections: { key: "supabase_connections", used: connActive, limit: connLimit, percent: connPercent, unit: "count", source: "supabase", measuredAt, status: connStatus },
  };
}

export async function collectMonthlyVisitorsMetric(limits: CapacityLimits, measuredAt: string, now = new Date()): Promise<CapacityMetric> {
  const monthKey = monthKeyKst(now);
  const statusRes = await getMonthVisitorsStatus(monthKey, now);
  const used = statusRes.totalVisitors ?? 0;
  const limit = limits.monthlyVisitorsLimit;
  const percent = limit > 0 ? Math.round((used / limit) * 100) : 0;
  const isUnknown = statusRes.status === "unknown" || statusRes.totalVisitors === null;
  const status = isUnknown ? "unknown" : evaluateThresholdStatus(percent, limits.warnPercent, limits.criticalPercent);

  return {
    key: "monthly_visitors", used, limit, percent, unit: "visitors", source: "dailyStats", measuredAt, status,
    metadata: { monthKey, missingOrCappedDates: statusRes.missingOrCappedDates },
  };
}

export async function getCapacityMetrics(now = new Date()): Promise<{ metrics: CapacityMetric[]; limits: CapacityLimits; measuredAt: string }> {
  const measuredAt = now.toISOString(), limits = await getCapacityLimits();
  const [vercelSpend, supabaseMetrics, monthlyVisitors] = await Promise.all([
    collectVercelSpendMetric(limits, measuredAt),
    collectSupabaseMetrics(limits, measuredAt),
    collectMonthlyVisitorsMetric(limits, measuredAt, now),
  ]);
  return { metrics: [vercelSpend, supabaseMetrics.dbSize, supabaseMetrics.connections, monthlyVisitors], limits, measuredAt };
}
