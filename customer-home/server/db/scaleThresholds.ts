import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { captureServerError } from "../_core/monitoring.js";
import { monthKeyKst, toKstDate } from "../../shared/kst.js";
import { memo } from "./readMemo.js";
import { acquireCronLease, releaseCronLease } from "./cronLease.js";
import { claimScaleAlert } from "./scaleAlertClaim.js";

export interface ScaleThresholds {
  errorsWarn: number;
  errorsSentry: number;
  visitorsWarn: number;
  errorsMax: number;
  visitorsMax: number;
}

export const DEFAULT_SCALE_THRESHOLDS: ScaleThresholds = {
  errorsWarn: 3000, errorsSentry: 4500, visitorsWarn: 8000, errorsMax: 5000, visitorsMax: 10000,
};

export const ERRORS_WARN_THRESHOLD = 3000, ERRORS_SENTRY_REVIEW_THRESHOLD = 4500, VISITORS_WARN_THRESHOLD = 8000;
export const ERROR_GAUGE_LIMIT = 5000, VISITOR_GAUGE_LIMIT = 10000;
export const SCALE_KEYS = {
  ERRORS_WARN: "scale.errors_warn",
  ERRORS_SENTRY_REVIEW: "scale.errors_sentry_review",
  VISITORS_WARN: "scale.visitors_warn",
} as const;

export function getKstNextResetDays(refDate: Date = new Date()): number {
  const d = toKstDate(refDate);
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit",
  });
  const parts = formatter.format(d).split("-").map(Number);
  const y = parts[0];
  const m = parts[1];
  const nextY = m === 12 ? y + 1 : y;
  const nextM = m === 12 ? 1 : m + 1;
  const nextReset = new Date(`${nextY}-${String(nextM).padStart(2, "0")}-01T00:00:00+09:00`);
  const diffMs = nextReset.getTime() - d.getTime();
  return Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}
export async function getScaleThresholds(): Promise<ScaleThresholds> {
  try {
    const snap = await firestore.collection("systemConfigs").doc("scaleThresholds").get();
    if (snap?.exists) {
      const d = snap.data();
      const num = (v: any, def: number) => typeof v === "number" ? v : def;
      return {
        errorsWarn: num(d?.errorsWarn, DEFAULT_SCALE_THRESHOLDS.errorsWarn),
        errorsSentry: num(d?.errorsSentry, DEFAULT_SCALE_THRESHOLDS.errorsSentry),
        visitorsWarn: num(d?.visitorsWarn, DEFAULT_SCALE_THRESHOLDS.visitorsWarn),
        errorsMax: num(d?.errorsMax, DEFAULT_SCALE_THRESHOLDS.errorsMax),
        visitorsMax: num(d?.visitorsMax, DEFAULT_SCALE_THRESHOLDS.visitorsMax),
      };
    }
  } catch (err) { captureServerError(err, { stage: "scaleThresholds.getScaleThresholds" }); }
  return { ...DEFAULT_SCALE_THRESHOLDS };
}

export async function saveScaleThresholds(input: ScaleThresholds): Promise<void> {
  await firestore.collection("systemConfigs").doc("scaleThresholds").set({ ...input, updatedAt: new Date() }, { merge: true });
}

export async function getMonthErrorCount(monthKey: string): Promise<number> {
  return memo(`scaleThresholds:errors:${monthKey}`, 60000, async () => {
    const start = new Date(`${monthKey}-01T00:00:00+09:00`);
    const [y, m] = monthKey.split("-").map(Number);
    const end = m === 12 ? new Date(`${y + 1}-01-01T00:00:00+09:00`) : new Date(`${y}-${String(m + 1).padStart(2, "0")}-01T00:00:00+09:00`);
    let count = 0;
    try {
      const snap = await firestore.collection("clientErrors").where("lastSeenAt", ">=", Timestamp.fromDate(start)).limit(5000).get();
      for (const doc of snap.docs || []) {
        const d = doc.data();
        const dt = d.lastSeenAt?.toDate ? d.lastSeenAt.toDate() : (d.createdAt?.toDate ? d.createdAt.toDate() : null);
        if (!dt || (dt >= start && dt < end)) count += typeof d.count === "number" ? d.count : 1;
      }
    } catch (err) { captureServerError(err, { stage: "scaleThresholds.getMonthErrorCount" }); }
    return count;
  });
}

export async function getMonthVisitorCount(monthKey: string): Promise<number> {
  return memo(`scaleThresholds:visitors:${monthKey}`, 60000, async () => {
    const [y, m] = monthKey.split("-").map(Number);
    const start = new Date(`${monthKey}-01T00:00:00+09:00`);
    const end = m === 12 ? new Date(`${y + 1}-01-01T00:00:00+09:00`) : new Date(`${y}-${String(m + 1).padStart(2, "0")}-01T00:00:00+09:00`);
    try {
      const dailyStatsSnap = await firestore.collection("dailyStats").limit(100).get();
      let hasUniqueVisitors = false, totalVisitors = 0;
      for (const doc of dailyStatsSnap.docs || []) {
        const d = doc.data();
        if (String(d.date || "").startsWith(monthKey) && typeof d.uniqueVisitors === "number") {
          hasUniqueVisitors = true;
          totalVisitors += d.uniqueVisitors;
        }
      }
      if (hasUniqueVisitors) return totalVisitors;
    } catch (err) { captureServerError(err, { stage: "scaleThresholds.dailyStats" }); }

    let totalLeads = 0;
    try {
      const consultSnap = await firestore.collection("consultationRequests").limit(10000).get();
      for (const doc of consultSnap.docs || []) {
        const dt = doc.data().createdAt?.toDate ? doc.data().createdAt.toDate() : null;
        if (!dt || (dt >= start && dt < end)) totalLeads++;
      }
      const partnerSnap = await firestore.collection("partnerLeads").limit(10000).get();
      for (const doc of partnerSnap.docs || []) {
        const dt = doc.data().createdAt?.toDate ? doc.data().createdAt.toDate() : null;
        if (!dt || (dt >= start && dt < end)) totalLeads++;
      }
    } catch (err) { captureServerError(err, { stage: "scaleThresholds.leads" }); }
    return totalLeads;
  });
}

export async function runScaleThresholdChecks(targetMonth?: string): Promise<{
  month: string; errors: number; visitors: number; alertsSent: string[]; lockSkipped?: boolean;
}> {
  const monthKey = targetMonth || monthKeyKst();
  const lease = await acquireCronLease("scale-thresholds", 10 * 60 * 1000);
  if (!lease.ok) {
    return { month: monthKey, errors: 0, visitors: 0, alertsSent: [], lockSkipped: true };
  }

  try {
    const thresholds = await getScaleThresholds();
    const errors = await getMonthErrorCount(monthKey);
    const visitors = await getMonthVisitorCount(monthKey);
    const newlySent: string[] = [];

    if (errors >= thresholds.errorsWarn) {
      const claimed = await claimScaleAlert(monthKey, SCALE_KEYS.ERRORS_WARN, {
        recipientId: "president", type: SCALE_KEYS.ERRORS_WARN,
        title: `[규모 알림] 오류 ${thresholds.errorsWarn.toLocaleString()}건 한도 도달 (${errors.toLocaleString()}/${thresholds.errorsWarn.toLocaleString()})`,
        message: `이번 달 클라이언트 오류가 누적 ${errors.toLocaleString()}건에 도달했습니다. (주의 임계치: ${thresholds.errorsWarn.toLocaleString()}건)`,
        entityType: "scale_alert", entityId: monthKey,
      });
      if (claimed) newlySent.push(SCALE_KEYS.ERRORS_WARN);
    }

    if (errors >= thresholds.errorsSentry) {
      const claimed = await claimScaleAlert(monthKey, SCALE_KEYS.ERRORS_SENTRY_REVIEW, {
        recipientId: "president", type: SCALE_KEYS.ERRORS_SENTRY_REVIEW,
        title: `[규모 알림] 오류 ${thresholds.errorsSentry.toLocaleString()}건 한도 도달 (${errors.toLocaleString()}/${thresholds.errorsSentry.toLocaleString()}) — Sentry 전환 검토`,
        message: `이번 달 클라이언트 오류가 누적 ${errors.toLocaleString()}건에 도달했습니다. (한도: ${thresholds.errorsSentry.toLocaleString()}건) 자체 수집 한계에 근접하여 Sentry 전환 검토가 필요합니다.`,
        entityType: "scale_alert", entityId: monthKey,
      });
      if (claimed) newlySent.push(SCALE_KEYS.ERRORS_SENTRY_REVIEW);
    }

    if (visitors >= thresholds.visitorsWarn) {
      const claimed = await claimScaleAlert(monthKey, SCALE_KEYS.VISITORS_WARN, {
        recipientId: "president", type: SCALE_KEYS.VISITORS_WARN,
        title: `[규모 알림] 방문자 ${thresholds.visitorsWarn.toLocaleString()}명 한도 도달 (${visitors.toLocaleString()}/${thresholds.visitorsWarn.toLocaleString()})`,
        message: `이번 달 방문자(또는 접수 리드)가 누적 ${visitors.toLocaleString()}명에 도달했습니다. (주의 임계치: ${thresholds.visitorsWarn.toLocaleString()}명)`,
        entityType: "scale_alert", entityId: monthKey,
      });
      if (claimed) newlySent.push(SCALE_KEYS.VISITORS_WARN);
    }

    await firestore.collection("scaleAlerts").doc(monthKey).set({
      month: monthKey, errorCount: errors, visitorCount: visitors, updatedAt: Timestamp.fromDate(new Date()),
    }, { merge: true });

    return { month: monthKey, errors, visitors, alertsSent: newlySent };
  } finally {
    try { await releaseCronLease("scale-thresholds", lease.owner); } catch (e) {
      await captureServerError(e, { stage: "scaleThresholds.releaseCronLease" });
    }
  }
}

export async function getScaleStatus(targetMonth?: string): Promise<{
  monthKey: string; monthErrors: number; monthVisitors: number;
  errorLimit: number; visitorLimit: number; lastNotifiedAt: string | null;
  thresholds: ScaleThresholds; nextResetDays: number;
}> {
  const monthKey = targetMonth || monthKeyKst();
  const doc = await firestore.collection("scaleAlerts").doc(monthKey).get().catch(() => null);
  const data = doc?.exists ? doc.data() : null;
  const thresholds = await getScaleThresholds();

  const monthErrors = typeof data?.errorCount === "number" ? data.errorCount : await getMonthErrorCount(monthKey);
  const monthVisitors = typeof data?.visitorCount === "number" ? data.visitorCount : await getMonthVisitorCount(monthKey);
  const lastNotifiedAt = data?.lastNotifiedAt?.toDate
    ? data.lastNotifiedAt.toDate().toISOString()
    : (data?.lastNotifiedAt instanceof Date ? data.lastNotifiedAt.toISOString() : (typeof data?.lastNotifiedAt === "string" ? data.lastNotifiedAt : null));

  return {
    monthKey, monthErrors, monthVisitors,
    errorLimit: thresholds.errorsMax, visitorLimit: thresholds.visitorsMax,
    lastNotifiedAt, thresholds, nextResetDays: getKstNextResetDays(),
  };
}
