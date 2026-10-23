import { Redis } from "@upstash/redis";
import { ENV } from "../_core/env.js";
import { firestore } from "../_core/firestore.js";
import { captureServerError } from "../_core/monitoring.js";
import { ymdKst, startOfDayKst } from "../../shared/kst.js";
import type { BranchScope } from "../../shared/branchScope.js";
import { REDIS_COMMON_OPTS } from "./publicReadCache.js";
import { isHiddenFromCustomerLeads } from "../leadSourceMatch.js";
import { isWon } from "../../shared/leadOutcome.js";
import { fetchLiveMetricsCounts } from "./metricsCounts.js";
import { FIELD_STAFF_ROLES } from "../../shared/roles.js";
import { isTestAccountEmail } from "../../shared/testAccount.js";

export interface OpsLiveMetrics {
  todayNewLeads: number;
  inProgress: number;
  goldenTimeViolations: number;
  onDutyAgents: number;
  completionRate: number;
  todayAssigned: number;
  totalToday: number;
  callbackDueToday: number;
  avgResponseTimeMinutes: number | null;
  cachedAt: string;
  countIncludesHidden?: boolean;
}

const metricsCache = new Map<string, { timestamp: number; data: OpsLiveMetrics }>();
export const METRICS_CACHE_TTL_MS = 30_000;
let redisClient: Redis | null = null;
function getRedis(): Redis | null {
  const url = ENV?.upstashRedisRestUrl, token = ENV?.upstashRedisRestToken;
  if (!url || !token) return null;
  if (!redisClient) redisClient = new Redis({ url, token, ...REDIS_COMMON_OPTS });
  return redisClient;
}
export function _setRedisClientForTests(client: Redis | null) { redisClient = client; }
export function clearMetricsCache() { metricsCache.clear(); redisClient = null; }
function getScopeCacheKey(scope: BranchScope): string {
  if (scope.kind === "all") return "all";
  return "branch:" + [...scope.ids].sort().join(",");
}

async function fetchCollectionByBranch(
  collectionName: string, ids: string[], limitCount: number, orderDescBy?: string, dateFilter?: string
): Promise<any[]> {
  if (ids.length === 0) return [];
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += 10) chunks.push(ids.slice(i, i + 10));
  const snaps = await Promise.all(
    chunks.map((chunk) => {
      let q: FirebaseFirestore.Query = firestore.collection(collectionName).where("branchId", "in", chunk);
      if (dateFilter) q = q.where("date", "==", dateFilter);
      if (orderDescBy) q = q.orderBy(orderDescBy, "desc");
      return q.limit(limitCount).get();
    })
  );
  return snaps.flatMap((s) => s.docs);
}

export function computeMetricsFromDocs(
  consultations: any[],
  attendances: any[],
  now: Date = new Date()
): OpsLiveMetrics {
  const startOfDay = startOfDayKst(now);
  const endOfDay = new Date(startOfDay.getTime() + 24 * 3600 * 1000 - 1);
  const thirtyMinAgo = new Date(now.getTime() - 30 * 60 * 1000);
  let todayNewLeads = 0, inProgress = 0, goldenTimeViolations = 0, todayAssigned = 0;
  let todayCompleted = 0, totalToday = 0, callbackDueToday = 0, totalResponseMs = 0, responseCount = 0;

  for (const doc of consultations) {
    const data = typeof doc.data === "function" ? doc.data() : doc;
    if (isHiddenFromCustomerLeads(data)) continue;
    const rawCreated = data.createdAt;
    const createdAt = rawCreated?.toDate ? rawCreated.toDate() : rawCreated ? new Date(rawCreated) : new Date();

    const isToday = createdAt >= startOfDay && createdAt <= endOfDay;
    if (isToday) {
      totalToday++;
      if (data.leadStage === "new" || !data.leadStage) todayNewLeads++;
      if (data.assigneeId || data.assignedToUserId) todayAssigned++;
      if (isWon(data)) todayCompleted++;
    }

    if (data.leadStage === "consulting" || data.leadStage === "installation_review") inProgress++;

    // 골든타임 30분 판정: 생성 후 30분이 지났는데 아직 new 단계이거나 미접촉 상태
    const isNewOrUnassigned = (data.leadStage === "new" || !data.leadStage) || (!(data.assigneeId || data.assignedToUserId) && !isWon(data) && data.leadStage !== "lost");
    if (isNewOrUnassigned && createdAt < thirtyMinAgo) goldenTimeViolations++;

    // 오늘 재통화 예정
    const rawCallback = data.callbackAt;
    if (rawCallback) {
      const callbackAt = rawCallback?.toDate ? rawCallback.toDate() : new Date(rawCallback);
      if (callbackAt >= startOfDay && callbackAt <= endOfDay) callbackDueToday++;
    }

    // 첫 응답 소요 시간
    if (data.firstContactAt) {
      const firstContact = data.firstContactAt?.toDate ? data.firstContactAt.toDate() : new Date(data.firstContactAt);
      const diffMs = firstContact.getTime() - createdAt.getTime();
      if (diffMs > 0 && diffMs < 24 * 3600 * 1000) { totalResponseMs += diffMs; responseCount++; }
    }
  }

  const completionRate = totalToday > 0 ? Math.round((todayCompleted / totalToday) * 100) : 0;
  const avgResponseTimeMinutes = responseCount > 0 ? Math.round(totalResponseMs / responseCount / 60000) : null;

  // 출근 인원 계산: listOnDutyAgents와 동일한 기준 적용
  const todayStr = ymdKst(now);
  const byOpenId = new Map<string, any>();
  for (let i = 0; i < attendances.length; i++) {
    const att = attendances[i];
    const data = typeof att.data === "function" ? att.data() : att;
    const docId = att.id || data.id || data.openId || data.agentId;
    if (data.systemAccount === true || isTestAccountEmail(data.email)) continue;
    if (data.role && !FIELD_STAFF_ROLES.includes(data.role)) continue;
    const k = data.openId || data.agentId || docId || `idx_${i}`;
    if (!byOpenId.has(k) || docId === k) byOpenId.set(k, data);
  }
  let onDutyAgents = 0;
  Array.from(byOpenId.values()).forEach((data) => {
    const st = data.workStatus || data.status;
    const isToday = !data.date || data.date === todayStr;
    if (isToday && (st === "on_duty" || st === "on")) onDutyAgents++;
  });

  return {
    todayNewLeads,
    inProgress,
    goldenTimeViolations,
    onDutyAgents,
    completionRate,
    todayAssigned,
    totalToday,
    callbackDueToday,
    avgResponseTimeMinutes,
    cachedAt: now.toISOString(),
  };
}

export async function getOpsLiveMetrics(
  forceRefresh = false,
  scope: BranchScope = { kind: "all" }
): Promise<OpsLiveMetrics> {
  const now = new Date();
  if (scope.kind === "only" && scope.ids.length === 0) return computeMetricsFromDocs([], [], now);
  const cacheKey = getScopeCacheKey(scope);
  const cached = metricsCache.get(cacheKey);
  if (!forceRefresh && cached && Date.now() - cached.timestamp < METRICS_CACHE_TTL_MS) {
    return cached.data;
  }
  const redisKey = `metrics:live:${cacheKey}`;
  if (!forceRefresh) {
    try {
      const redis = getRedis();
      if (redis) {
        const raw = await redis.get<OpsLiveMetrics | string>(redisKey);
        if (raw) {
          const data: OpsLiveMetrics = typeof raw === "string" ? JSON.parse(raw) : raw;
          const parsedTimestamp = data?.cachedAt ? new Date(data.cachedAt).getTime() : NaN;
          const timestamp = Number.isFinite(parsedTimestamp) ? parsedTimestamp : Date.now();
          metricsCache.set(cacheKey, { timestamp, data });
          return data;
        }
      }
    } catch { /* fallback to compute */ }
  }

  try {
    const todayStr = ymdKst(now);
    let leadsDocs: any[], attDocs: any[];
    if (scope.kind === "only") {
      [leadsDocs, attDocs] = await Promise.all([
        fetchCollectionByBranch("consultationRequests", scope.ids, 300, "createdAt"),
        fetchCollectionByBranch("agentAttendances", scope.ids, 100, undefined, todayStr),
      ]);
    } else {
      const [leadsSnap, attSnap] = await Promise.all([
        firestore.collection("consultationRequests").orderBy("createdAt", "desc").limit(300).get(),
        firestore.collection("agentAttendances").where("date", "==", todayStr).limit(100).get(),
      ]);
      leadsDocs = leadsSnap.docs; attDocs = attSnap.docs;
    }

    const result = computeMetricsFromDocs(leadsDocs, attDocs, now);
    const counts = await fetchLiveMetricsCounts(scope, now);
    if (counts.totalToday !== null) result.totalToday = counts.totalToday;
    if (counts.inProgress !== null) result.inProgress = counts.inProgress;
    result.countIncludesHidden = counts.countIncludesHidden;
    metricsCache.set(cacheKey, { timestamp: Date.now(), data: result });
    const redis = getRedis();
    if (redis) redis.set(redisKey, JSON.stringify(result), { ex: 60 }).catch(() => undefined);
    return result;
  } catch (e) {
    captureServerError(e, { stage: "metrics.getOpsLiveMetrics" });
    throw e;
  }
}
