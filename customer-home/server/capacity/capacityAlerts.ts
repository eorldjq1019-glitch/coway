import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { monthKeyKst } from "../../shared/kst.js";
import { backfillDailyVisitors } from "../db/dailyVisitors.js";
import { getCapacityMetrics, type CapacityMetric, type CapacityLimits, type CapacityMetricKey } from "./capacityMetrics.js";

export const METRIC_LABELS: Record<CapacityMetricKey, string> = {
  vercel_spend: "Vercel 지출",
  supabase_db_size: "Supabase DB 용량",
  supabase_connections: "Supabase 연결 수",
  monthly_visitors: "월 방문자 수",
};

export interface DispatchAlertResult {
  created: boolean;
  docId: string;
}

export async function dispatchCapacityAlert(
  metric: CapacityMetric,
  limits: CapacityLimits,
  stage: "warn" | "critical",
  now = new Date()
): Promise<DispatchAlertResult> {
  const periodKey = metric.key === "vercel_spend"
    ? String(metric.metadata?.billingCycleId || `cycle_${monthKeyKst(now)}`)
    : monthKeyKst(now);

  const docId = `${periodKey}_${metric.key}_${stage}`;
  const alertRef = firestore.collection("capacityAlerts").doc(docId);
  const label = METRIC_LABELS[metric.key] || metric.key;
  const message = `[용량 경고] ${label} ${metric.percent}% (${metric.used}/${metric.limit}) — 대비 필요`;
  const phone = limits.capacityAlertPhone?.trim();
  const hasPhone = Boolean(phone && phone.length >= 10);

  const result = await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(alertRef);
    if (snap.exists) return { created: false, docId };

    const notifRef = firestore.collection("operatorNotifications").doc();
    tx.set(notifRef, {
      recipientId: "president",
      type: `capacity.${metric.key}.${stage}`,
      title: message,
      message,
      entityType: "capacity_alert",
      entityId: docId,
      createdAt: Timestamp.fromDate(now),
    });

    tx.set(alertRef, {
      periodKey,
      metricKey: metric.key,
      stage,
      percent: metric.percent,
      used: metric.used,
      limit: metric.limit,
      message,
      sms: {
        status: hasPhone ? "pending" : "skipped",
        attempts: 0,
        phone: hasPhone ? phone : null,
      },
      createdAt: Timestamp.fromDate(now),
      updatedAt: Timestamp.fromDate(now),
    });

    return { created: true, docId };
  });

  if (result.created && hasPhone && phone) {
    await processSmsSend(docId, phone, message);
  }
  return result;
}

export async function processSmsSend(docId: string, phone: string, text: string): Promise<boolean> {
  const alertRef = firestore.collection("capacityAlerts").doc(docId);
  const acquired = await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(alertRef);
    if (!snap.exists) return false;
    const sms = snap.data()?.sms;
    if (sms?.status !== "pending" && sms?.status !== "failed") return false;
    tx.update(alertRef, {
      "sms.status": "sending",
      "sms.attempts": (sms?.attempts ?? 0) + 1,
      "sms.lastAttemptAt": Timestamp.fromDate(new Date()),
      updatedAt: Timestamp.fromDate(new Date()),
    });
    return true;
  });

  if (!acquired) return false;

  try {
    const { loadSmsProviderConfig, sendViaProvider } = await import("../sms/smsProvider.js");
    const config = await loadSmsProviderConfig();
    const res = await sendViaProvider(config, { to: phone, text });
    if (res?.ok || (res as any)?.success) {
      await alertRef.update({ "sms.status": "sent", "sms.sentAt": Timestamp.fromDate(new Date()), updatedAt: Timestamp.fromDate(new Date()) });
      return true;
    }
    await alertRef.update({ "sms.status": "failed", "sms.error": res?.error || "provider_failed", updatedAt: Timestamp.fromDate(new Date()) });
  } catch (err: any) {
    await alertRef.update({ "sms.status": "failed", "sms.error": String(err?.message || err), updatedAt: Timestamp.fromDate(new Date()) });
  }
  return false;
}

export async function runCapacityCheck(nightlyStartMs: number = Date.now()): Promise<{ ok: boolean; skipped?: boolean }> {
  if (Date.now() - nightlyStartMs > 20000) return { ok: true, skipped: true };

  await backfillDailyVisitors(monthKeyKst(new Date()), 7).catch(() => []);

  const { metrics, limits } = await getCapacityMetrics();
  for (const m of metrics) {
    if (m.status === "warn" || m.status === "critical") {
      // 알림 트랜잭션 장애를 삼키지 않고 다시 던짐 (야간 단계 실패로 남김)
      await dispatchCapacityAlert(m, limits, m.status);
    }
  }

  // failed & attempts < 3 문자 재발송
  const failedSnaps = await firestore.collection("capacityAlerts").where("sms.status", "==", "failed").limit(5).get().catch(() => null);
  for (const doc of failedSnaps?.docs || []) {
    const data = doc.data();
    if (typeof data.sms?.attempts === "number" && data.sms.attempts < 3 && data.sms?.phone) {
      await processSmsSend(doc.id, data.sms.phone, data.message).catch(() => null);
    }
  }

  // sending 1시간 초과 건 stuck 판정 및 알림 기록을 원자적 트랜잭션으로 처리
  const oneHourAgoMs = Date.now() - 60 * 60 * 1000;
  const sendingSnaps = await firestore.collection("capacityAlerts").where("sms.status", "==", "sending").limit(10).get().catch(() => null);
  for (const doc of sendingSnaps?.docs || []) {
    const alertRef = firestore.collection("capacityAlerts").doc(doc.id);
    await firestore.runTransaction(async (tx) => {
      const snap = await tx.get(alertRef);
      if (!snap.exists) return;
      const data = snap.data();
      if (data?.sms?.status !== "sending") return;

      const lastAt = data.sms?.lastAttemptAt?.toDate
        ? data.sms.lastAttemptAt.toDate().getTime()
        : (data.sms?.lastAttemptAt instanceof Date ? data.sms.lastAttemptAt.getTime() : null);
      if (!lastAt || lastAt >= oneHourAgoMs) return;

      tx.update(alertRef, {
        "sms.status": "stuck",
        updatedAt: Timestamp.fromDate(new Date()),
      });

      const notifRef = firestore.collection("operatorNotifications").doc();
      tx.set(notifRef, {
        recipientId: "president",
        type: "capacity.sms_stuck",
        title: "문자 발송 여부 확인 필요",
        message: `[용량 알림] ${doc.id} 건의 알림 문자가 1시간 이상 sending 상태로 유지되어 stuck 처리되었습니다. 문자 발송 여부 확인이 필요합니다.`,
        entityType: "capacity_alert",
        entityId: doc.id,
        createdAt: Timestamp.fromDate(new Date()),
      });
    });
  }

  return { ok: true };
}
