import { Redis } from "@upstash/redis";
import { ENV } from "../_core/env.js";
import { firestore } from "../_core/firestore.js";
import { ymdKst, monthKeyKst } from "../../shared/kst.js";
import { isWon, toDate } from "../../shared/leadOutcome.js";
import { listOrganizationUnits } from "./business.org.js";
import { REDIS_COMMON_OPTS } from "./publicReadCache.js";
import { captureServerError } from "../_core/monitoring.js";

export interface MonthSummary {
  contractCount: number;
  contractMonthlyFee: number;
  fromQuote: number;
  fromPlan: number;
  missing: number;
  feeBasis: { total: number; fromQuote: number; fromPlan: number; missing: number };
}
export interface DailyStat { date: string; leads: number; contracts: number }
export interface BranchStat { branchId: string; branchName: string; leads: number; contracts: number }
export interface OverviewSummaryData {
  month: MonthSummary;
  daily: DailyStat[];
  byBranch: BranchStat[];
  funnel: null | Array<{ step: string; count: number | null }>;
  truncated: boolean;
}

const memoryCache = new Map<number, { data: OverviewSummaryData; expiresAt: number }>();
const inFlight = new Map<number, Promise<OverviewSummaryData>>();
let redisClient: Redis | null = null;

function getRedis(): Redis | null {
  const url = ENV?.upstashRedisRestUrl, token = ENV?.upstashRedisRestToken;
  if (!url || !token) return null;
  if (!redisClient) redisClient = new Redis({ url, token, ...REDIS_COMMON_OPTS });
  return redisClient;
}

export function _setRedisClientForTests(client: Redis | null) { redisClient = client; }
export function clearOverviewCache() {
  memoryCache.clear();
  inFlight.clear();
  redisClient = null;
}

export async function getOverviewSummary(input: {
  days?: number;
  forceRefresh?: boolean;
  now?: Date;
} = {}): Promise<OverviewSummaryData> {
  const days = input.days === 7 || input.days === 90 ? input.days : 30;
  const now = input.now ?? new Date();

  if (!input.forceRefresh) {
    const mem = memoryCache.get(days);
    if (mem && Date.now() < mem.expiresAt) return mem.data;
    try {
      const redis = getRedis();
      if (redis) {
        const raw = await redis.get<OverviewSummaryData | string>(`overview:v1:days:${days}`);
        if (raw) {
          const data: OverviewSummaryData = typeof raw === "string" ? JSON.parse(raw) : raw;
          memoryCache.set(days, { data, expiresAt: Date.now() + 600_000 });
          return data;
        }
      }
    } catch { /* fallback */ }
    const existing = inFlight.get(days);
    if (existing) return existing;
  }

  const p = executeCompute(days, now).finally(() => inFlight.delete(days));
  if (!input.forceRefresh) inFlight.set(days, p);
  const result = await p;
  memoryCache.set(days, { data: result, expiresAt: Date.now() + 600_000 });
  try {
    const redis = getRedis();
    if (redis) redis.set(`overview:v1:days:${days}`, JSON.stringify(result), { ex: 600 }).catch((e) => captureServerError(e, { stage: "overview.redis.set" }));
  } catch { /* ignore */ }
  return result;
}

async function executeCompute(days: number, now: Date): Promise<OverviewSummaryData> {
  const currentMonth = monthKeyKst(now);
  const startOfMonthKst = new Date(`${currentMonth}-01T00:00:00+09:00`);
  const dailyDates: string[] = [];
  const dailyMap = new Map<string, DailyStat>();
  const todayMid = new Date(`${ymdKst(now)}T00:00:00+09:00`);

  for (let i = days - 1; i >= 0; i--) {
    const dStr = ymdKst(new Date(todayMid.getTime() - i * 86_400_000));
    dailyDates.push(dStr);
    dailyMap.set(dStr, { date: dStr, leads: 0, contracts: 0 });
  }

  const minCreatedAt = new Date(`${dailyDates[0] ?? ymdKst(now)}T00:00:00+09:00`);
  const minContractedAt = minCreatedAt < startOfMonthKst ? minCreatedAt : startOfMonthKst;

  const [lSnap, cSnap] = await Promise.all([
    firestore.collection("consultationRequests").where("createdAt", ">=", minCreatedAt).limit(5001).get(),
    firestore.collection("consultationRequests").where("contractedAt", ">=", minContractedAt).limit(5001).get(),
  ]);

  const truncated = lSnap.docs.length > 5000 || cSnap.docs.length > 5000;
  const lDocs = lSnap.docs.length > 5000 ? lSnap.docs.slice(0, 5000) : lSnap.docs;
  const cDocs = cSnap.docs.length > 5000 ? cSnap.docs.slice(0, 5000) : cSnap.docs;

  let contractCount = 0, contractMonthlyFee = 0, fromQuote = 0, fromPlan = 0, missing = 0;
  for (const doc of cDocs) {
    const d: any = typeof doc.data === "function" ? doc.data() : doc;
    if (d.status === "deleted" || d.isPurged === true || d.contractedAt == null || d.contractedAt === "") continue;
    if (d.leadStage && !isWon(d)) continue;
    const cd = toDate(d.contractedAt);
    if (!cd || monthKeyKst(cd) !== currentMonth) continue;
    contractCount++;
    const qFee = Number(d.quoteSnapshot?.monthlyFee), pFee = Number(d.planJson?.monthlyTotal);
    if (!isNaN(qFee) && qFee > 0) { contractMonthlyFee += qFee; fromQuote++; }
    else if (!isNaN(pFee) && pFee > 0) { contractMonthlyFee += pFee; fromPlan++; }
    else missing++;
  }

  for (const doc of lDocs) {
    const d: any = typeof doc.data === "function" ? doc.data() : doc;
    if (d.status === "deleted" || d.isPurged === true) continue;
    const cd = toDate(d.createdAt);
    if (!cd) continue;
    const entry = dailyMap.get(ymdKst(cd));
    if (entry) entry.leads++;
  }

  for (const doc of cDocs) {
    const d: any = typeof doc.data === "function" ? doc.data() : doc;
    if (d.status === "deleted" || d.isPurged === true || d.contractedAt == null || d.contractedAt === "") continue;
    if (d.leadStage && !isWon(d)) continue;
    const cd = toDate(d.contractedAt);
    if (!cd) continue;
    const entry = dailyMap.get(ymdKst(cd));
    if (entry) entry.contracts++;
  }

  const orgs = await listOrganizationUnits().catch(() => []);
  const orgNameMap = new Map(orgs.map((o) => [o.id, o.name]));
  const branchMap = new Map<string, BranchStat>();
  const getBranch = (bIdRaw: unknown, fb?: string): BranchStat => {
    const bId = typeof bIdRaw === "string" && bIdRaw ? bIdRaw : "unassigned";
    let entry = branchMap.get(bId);
    if (!entry) {
      entry = { branchId: bId, branchName: orgNameMap.get(bId) || fb || (bId === "unassigned" ? "미지정" : bId), leads: 0, contracts: 0 };
      branchMap.set(bId, entry);
    }
    return entry;
  };

  for (const doc of lDocs) {
    const d: any = typeof doc.data === "function" ? doc.data() : doc;
    if (d.status === "deleted" || d.isPurged === true) continue;
    const cd = toDate(d.createdAt);
    if (cd && dailyMap.has(ymdKst(cd))) getBranch(d.branchId, d.branchName).leads++;
  }
  for (const doc of cDocs) {
    const d: any = typeof doc.data === "function" ? doc.data() : doc;
    if (d.status === "deleted" || d.isPurged === true || d.contractedAt == null || d.contractedAt === "") continue;
    if (d.leadStage && !isWon(d)) continue;
    const cd = toDate(d.contractedAt);
    if (cd && dailyMap.has(ymdKst(cd))) getBranch(d.branchId, d.branchName).contracts++;
  }

  return {
    month: {
      contractCount, contractMonthlyFee, fromQuote, fromPlan, missing,
      feeBasis: { total: contractMonthlyFee, fromQuote, fromPlan, missing },
    },
    daily: dailyDates.map((d) => dailyMap.get(d) ?? { date: d, leads: 0, contracts: 0 }),
    byBranch: Array.from(branchMap.values()).sort((a, b) => b.contracts - a.contracts || b.leads - a.leads),
    funnel: null,
    truncated,
  };
}
