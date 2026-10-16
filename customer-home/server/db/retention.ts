import { Timestamp, FieldValue } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { expireUnconfirmedAgentIntakes } from "./agentIntake.js";
import { captureServerError } from "../_core/monitoring.js";
import { archiveAuditLogsOlderThan, type ArchiveAuditLogsResult } from "./auditLogArchive.js";
import { decryptLeadField, maskDisplayName } from "./leadCrypto.js";
import { purgeMessageJobsOlderThan } from "./messageJobRetention.js";
import { purgeLeadRelated } from "./retentionScope.js";
import { acquireCronLease, releaseCronLease } from "./cronLease.js";
import { ymdKst } from "../../shared/kst.js";
export { purgeClientErrors } from "./clientErrors.js";
export { archiveAuditLogsOlderThan };
export interface RetentionRunRecord { id: string; runAt: Date; retentionDays: number; cutoffDate: Date; processedCount: number; triggeredBy: string; }

export async function getRetentionDays(): Promise<number> {
  try {
    const snap = await firestore.collection("systemConfigs").doc("retention").get();
    const rd = snap.data()?.retentionDays;
    if (snap.exists && typeof rd === "number") return rd;
  } catch (e) { captureServerError(e, { stage: "retention.getRetentionDays" }); }
  return DEFAULT_GENERAL_RETENTION_DAYS;
}

export const CONTRACT_RETENTION_DAYS = 1826, DEFAULT_GENERAL_RETENTION_DAYS = 1826;

export function isContractLead(doc: any): boolean {
  if (!doc) return false;
  return Boolean(doc.status === "installed" || doc.status === "completed" || doc.leadStage === "installed" ||
    (typeof doc.contractNumber === "string" && doc.contractNumber.trim() !== "") || (typeof doc.contractNumber === "number" && !isNaN(doc.contractNumber)));
}

export function resolveRetentionDays(doc: any, defaultDays = DEFAULT_GENERAL_RETENTION_DAYS): number {
  return isContractLead(doc) ? CONTRACT_RETENTION_DAYS : defaultDays;
}

export function getRetentionBaseDate(doc: any): Date {
  if (!doc) return new Date();
  const toDate = (v: any): Date | null => {
    if (!v) return null;
    if (typeof v.toDate === "function") return v.toDate();
    if (v instanceof Date) return v;
    const d = new Date(v);
    return isNaN(d.getTime()) ? null : d;
  };
  if (isContractLead(doc)) {
    return toDate(doc.contractCompletedAt) || toDate(doc.installedAt) || toDate(doc.updatedAt) || toDate(doc.createdAt) || new Date();
  }
  const updated = toDate(doc.updatedAt);
  const created = toDate(doc.createdAt);
  if (updated && created) return updated.getTime() >= created.getTime() ? updated : created;
  return updated || created || new Date();
}

export function computeCutoffDate(retentionDays: number, now: Date = new Date()): Date {
  return new Date(now.getTime() - retentionDays * 24 * 60 * 60 * 1000);
}

export async function runLeadRetentionPurge(
  triggeredBy = "system", customRetentionDays?: number
): Promise<{ processedCount: number; cutoffDate: Date; hasMore: boolean; lockSkipped?: boolean }> {
  const retentionDays = customRetentionDays ?? (await getRetentionDays());
  const now = new Date();
  const cutoffDate = computeCutoffDate(retentionDays, now);
  const lease = await acquireCronLease("retention-purge", 10 * 60 * 1000);
  if (!lease.ok) {
    return { processedCount: 0, cutoffDate, hasMore: false, lockSkipped: true };
  }
  let processedCount = 0;
  let lastDoc: any = null;
  let hasMore = false;

  try {
    const incompleteSnap = await firestore.collection("consultationRequests").where("purgeIncomplete", "==", true).limit(100).get();
    if (incompleteSnap?.docs) {
      for (const doc of incompleteSnap.docs) {
        const d = doc.data();
        const legalHold = typeof d?.retentionLegalHold === "boolean" ? d.retentionLegalHold : (isContractLead(d) ?? true);
        const r = await purgeLeadRelated(doc.id, { legalHold });
        if (r.errors.length === 0) {
          await doc.ref.update({ relatedPurgedAt: Timestamp.fromDate(now), purgeIncomplete: FieldValue.delete() });
        }
      }
    }
  } catch (e) { captureServerError(e, { stage: "retention.retryIncomplete" }); }

  try {
    for (let round = 0; round < 20; round++) {
      let q: any = firestore.collection("consultationRequests").where("createdAt", "<=", Timestamp.fromDate(cutoffDate)).orderBy("createdAt", "asc");
      if (lastDoc) q = q.startAfter(lastDoc);
      const snap = await q.limit(100).get();
      if (!snap?.docs || snap.docs.length === 0) break;

      const batch = firestore.batch();
      let unpurgedInBatch = 0;
      const purgedDocsInRound: { id: string; data: any; ref: any; legalHold: boolean }[] = [];

      for (const doc of snap.docs) {
        const data = doc.data();
        if (data?.isPurged && !data?.purgeIncomplete) continue;
        const requiredDays = resolveRetentionDays(data, retentionDays);
        if (getRetentionBaseDate(data).getTime() > computeCutoffDate(requiredDays, now).getTime()) continue;

        const legalHold = typeof data?.retentionLegalHold === "boolean" ? data.retentionLegalHold : isContractLead(data);
        batch.set(doc.ref, {
          name: "***", phone: "010-****-****", email: data?.email ? "***@***.***" : null, isPurged: true,
          purgeIncomplete: true,
          purgedAt: Timestamp.fromDate(now), purgedReason: `보유기간(${requiredDays}일) 만료에 따른 자동 비식별 파기`,
          retentionLegalHold: legalHold,
        }, { merge: true });
        unpurgedInBatch++; processedCount++;
        purgedDocsInRound.push({ id: doc.id, data, ref: doc.ref, legalHold });
      }

      if (unpurgedInBatch > 0) {
        await batch.commit();
        for (const pDoc of purgedDocsInRound) {
          const r = await purgeLeadRelated(pDoc.id, { legalHold: pDoc.legalHold });
          if (r.errors.length === 0) await pDoc.ref.update({ relatedPurgedAt: Timestamp.fromDate(now), purgeIncomplete: FieldValue.delete() });
          else await pDoc.ref.update({ purgeIncomplete: true });
        }
      }

      lastDoc = snap.docs[snap.docs.length - 1];
      if (round === 19 && snap.docs.length === 100) hasMore = true;
      if (snap.docs.length < 100) break;
    }

    try { await purgeMessageJobsOlderThan(cutoffDate, now); } catch (e) { captureServerError(e, { stage: "retention.messageJobs" }); }

    if (hasMore) {
      try {
        const kstYmd = ymdKst(now).replace(/-/g, "");
        const notifId = `retention_hasmore_${kstYmd}`;
        const notifRef = firestore.collection("operatorNotifications").doc(notifId);
        await notifRef.create({
          targetRole: "manager", title: "데이터 보존 처리 2,000건 상한 도달",
          message: "보존 기간 만료 데이터가 1회 상한(2,000건)에 도달하여 추가 처리가 필요합니다.", isRead: false, createdAt: Timestamp.fromDate(now),
        }).catch((err: any) => {
          if (err?.code === 6 || err?.code === "already-exists" || String(err).includes("ALREADY_EXISTS")) return;
          captureServerError(err, { stage: "retention.operatorNotification" });
        });
      } catch (e) { captureServerError(e, { stage: "retention.operatorNotification" }); }
    }

    try { const { expiredCount } = await expireUnconfirmedAgentIntakes(); processedCount += expiredCount; } catch (e) { captureServerError(e, { stage: "retention.expireUnconfirmedAgentIntakes" }); }

    await firestore.collection("retention_runs").add({
      runAt: Timestamp.fromDate(now), retentionDays, cutoffDate: Timestamp.fromDate(cutoffDate), processedCount, hasMore, triggeredBy,
    });

    return { processedCount, cutoffDate, hasMore };
  } finally {
    try { await releaseCronLease("retention-purge", lease.owner); } catch (e) {
      await captureServerError(e, { stage: "retention.releaseCronLease" });
    }
  }
}

export async function purgeAuditLogs(): Promise<ArchiveAuditLogsResult> {
  return archiveAuditLogsOlderThan(365);
}

export async function purgeLeadImmediately(
  consultationId: string, optionsOrRequestedBy?: string | { reason?: string; actorId?: string }
): Promise<{ maskedName?: string; alreadyPurged?: boolean }> {
  const ref = firestore.collection("consultationRequests").doc(String(consultationId));
  const snap = await ref.get();
  if (!snap.exists) throw new Error("해당 상담 건을 찾을 수 없습니다.");
  const data = snap.data();
  const rawName = data?.name;
  const maskedName = rawName ? maskDisplayName(decryptLeadField(rawName, false)) : undefined;

  if (data?.isPurged && data?.relatedPurgedAt && !data?.purgeIncomplete) {
    return { maskedName, alreadyPurged: true };
  }

  const reason = typeof optionsOrRequestedBy === "object" ? optionsOrRequestedBy.reason || "customer_deletion_request" : optionsOrRequestedBy || "customer_deletion_request";
  const now = new Date();
  const legalHold = typeof data?.retentionLegalHold === "boolean" ? data.retentionLegalHold : isContractLead(data);
  await ref.set({
    name: "***", phone: "010-****-****", email: null, region: null, status: "deleted", leadStage: "lost",
    isPurged: true, purgeIncomplete: true, purgedAt: Timestamp.fromDate(now), purgedReason: `고객 정보 삭제 요청에 따른 즉시 파기 (${reason})`,
    deletedAt: Timestamp.fromDate(now), updatedAt: Timestamp.fromDate(now), retentionLegalHold: legalHold,
  }, { merge: true });

  const r = await purgeLeadRelated(String(consultationId), { legalHold });
  if (r.errors.length === 0) {
    await ref.update({ relatedPurgedAt: Timestamp.fromDate(now), purgeIncomplete: FieldValue.delete() });
  } else {
    await ref.update({ purgeIncomplete: true });
  }

  await firestore.collection("retention_runs").add({
    runAt: Timestamp.fromDate(now), retentionDays: 0, cutoffDate: Timestamp.fromDate(now),
    processedCount: 1, triggeredBy: `immediate_purge:${reason}`, relatedPurgeCounts: r,
  });
  return { maskedName };
}
