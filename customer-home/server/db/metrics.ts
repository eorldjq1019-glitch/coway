import { firestore } from "../_core/firestore.js";
import { ymdKst } from "../../shared/kst.js";

export interface OpsLiveMetrics {
  todayNewLeads: number;
  inProgress: number;
  goldenTimeViolations: number;
  onDutyAgents: number;
  completionRate: number;
  todayAssigned: number;
  totalToday: number;
  callbackDueToday: number;
  avgResponseTimeMinutes: number;
  cachedAt: string;
}

let metricsCache: { timestamp: number; data: OpsLiveMetrics } | null = null;
export const METRICS_CACHE_TTL_MS = 30_000;

export function clearMetricsCache() {
  metricsCache = null;
}

export function computeMetricsFromDocs(
  consultations: any[],
  attendances: any[],
  now: Date = new Date()
): OpsLiveMetrics {
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const thirtyMinAgo = new Date(now.getTime() - 30 * 60 * 1000);

  let todayNewLeads = 0;
  let inProgress = 0;
  let goldenTimeViolations = 0;
  let todayAssigned = 0;
  let todayCompleted = 0;
  let totalToday = 0;
  let callbackDueToday = 0;
  let totalResponseMs = 0;
  let responseCount = 0;

  for (const doc of consultations) {
    const data = typeof doc.data === "function" ? doc.data() : doc;
    const rawCreated = data.createdAt;
    const createdAt = rawCreated?.toDate ? rawCreated.toDate() : rawCreated ? new Date(rawCreated) : new Date();

    const isToday = createdAt >= startOfDay && createdAt <= endOfDay;
    if (isToday) {
      totalToday++;
      if (data.leadStage === "new" || !data.leadStage) {
        todayNewLeads++;
      }
      if (data.assigneeId) {
        todayAssigned++;
      }
      if (data.leadStage === "won" || data.leadStage === "contract_ready") {
        todayCompleted++;
      }
    }

    if (data.leadStage === "consulting" || data.leadStage === "contact_attempt" || data.leadStage === "installation_review") {
      inProgress++;
    }

    // 골든타임 30분 판정: 생성 후 30분이 지났는데 아직 new 단계이거나 미접촉 상태
    const isNewOrUnassigned = data.leadStage === "new" || data.leadStage === "lead_received" || (!data.assigneeId && data.leadStage !== "won" && data.leadStage !== "cancelled");
    if (isNewOrUnassigned && createdAt < thirtyMinAgo) {
      goldenTimeViolations++;
    }

    // 오늘 재통화 예정
    const rawCallback = data.callbackAt;
    if (rawCallback) {
      const callbackAt = rawCallback?.toDate ? rawCallback.toDate() : new Date(rawCallback);
      if (callbackAt >= startOfDay && callbackAt <= endOfDay) {
        callbackDueToday++;
      }
    }

    // 첫 응답 소요 시간
    if (data.firstContactAt) {
      const firstContact = data.firstContactAt?.toDate ? data.firstContactAt.toDate() : new Date(data.firstContactAt);
      const diffMs = firstContact.getTime() - createdAt.getTime();
      if (diffMs > 0 && diffMs < 24 * 3600 * 1000) {
        totalResponseMs += diffMs;
        responseCount++;
      }
    }
  }

  const completionRate = totalToday > 0 ? Math.round((todayCompleted / totalToday) * 100) : 0;
  const avgResponseTimeMinutes = responseCount > 0 ? Math.round(totalResponseMs / responseCount / 60000) : 12;

  // 출근 인원 계산
  let onDutyAgents = 0;
  const todayStr = ymdKst(now);
  for (const att of attendances) {
    const data = typeof att.data === "function" ? att.data() : att;
    const st = data.workStatus || data.status;
    if (data.date === todayStr && (st === "on_duty" || st === "on")) {
      onDutyAgents++;
    }
  }

  return {
    todayNewLeads,
    inProgress,
    goldenTimeViolations,
    onDutyAgents: Math.max(
      onDutyAgents,
      attendances.filter((a: any) => {
        const s = a.workStatus || a.status || a.data?.()?.workStatus || a.data?.()?.status;
        return s === "on_duty" || s === "on";
      }).length
    ),
    completionRate,
    todayAssigned,
    totalToday,
    callbackDueToday,
    avgResponseTimeMinutes,
    cachedAt: now.toISOString(),
  };
}

export async function getOpsLiveMetrics(forceRefresh = false): Promise<OpsLiveMetrics> {
  const now = new Date();
  if (!forceRefresh && metricsCache && Date.now() - metricsCache.timestamp < METRICS_CACHE_TTL_MS) {
    return metricsCache.data;
  }

  try {
    const [leadsSnap, attSnap] = await Promise.all([
      firestore.collection("consultationRequests").limit(300).get(),
      firestore.collection("agentAttendances").limit(100).get(),
    ]);

    const result = computeMetricsFromDocs(leadsSnap.docs, attSnap.docs, now);
    metricsCache = { timestamp: Date.now(), data: result };
    return result;
  } catch {
    const fallback = computeMetricsFromDocs([], [], now);
    return fallback;
  }
}
