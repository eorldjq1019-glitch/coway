import { firestore } from "../_core/firestore.js";
import { Timestamp, FieldPath } from "firebase-admin/firestore";
import { encryptSensitiveData, decryptSensitiveData } from "../_core/sensitiveEnvelope.js";
import { captureServerError } from "../_core/monitoring.js";

export async function storeSensitiveEnvelope(
  consultationId: string,
  plainText: string
): Promise<{ last4: string }> {
  const enc = encryptSensitiveData(plainText);
  await firestore.collection("sensitiveEnvelopes").doc(consultationId).set({
    consultationId,
    cipherText: enc.cipherText,
    iv: enc.iv,
    authTag: enc.authTag,
    last4: enc.last4,
    createdAt: Timestamp.now(),
    expiresAt: Timestamp.fromDate(new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)),
  });
  return { last4: enc.last4 };
}

export async function revealSensitiveEnvelope(
  consultationId: string,
  actor: { id: string; role: string; name: string }
): Promise<{ plainText: string; last4: string }> {
  const docRef = firestore.collection("sensitiveEnvelopes").doc(consultationId);
  const snap = await docRef.get();
  if (!snap.exists) {
    throw new Error("민감정보 봉투가 존재하지 않거나 이미 삭제되었습니다.");
  }

  const data = snap.data() as any;
  const plainText = decryptSensitiveData({
    cipherText: data.cipherText,
    iv: data.iv,
    authTag: data.authTag,
  });

  // WORM 감사로그 기록
  await firestore.collection("auditLogs").add({
    action: "sensitive_envelope_reveal",
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    targetType: "consultation",
    targetId: consultationId,
    reason: "코웨이 본사 접수를 위한 계좌번호 1회 열람",
    createdAt: Timestamp.now(),
  }).catch((e) => {
    captureServerError(e, { stage: "sensitiveEnvelopes.revealAudit" });
  });

  return { plainText, last4: data.last4 };
}

export async function deleteSensitiveEnvelope(
  consultationId: string,
  reason = "hq_submitted"
): Promise<boolean> {
  const docRef = firestore.collection("sensitiveEnvelopes").doc(consultationId);
  const snap = await docRef.get();
  if (!snap.exists) return false;

  await docRef.delete();
  await firestore.collection("auditLogs").add({
    action: "sensitive_envelope_delete",
    targetId: consultationId,
    reason: `민감정보 봉투 파기 (${reason})`,
    createdAt: Timestamp.now(),
  }).catch((e) => {
    captureServerError(e, { stage: "sensitiveEnvelopes.deleteAudit" });
  });

  return true;
}

export const DEFAULT_SENSITIVE_ENVELOPE_DAYS = 60;
export const MIN_SENSITIVE_ENVELOPE_DAYS = 30;
export const MAX_SENSITIVE_ENVELOPE_DAYS = 90;

export async function getSensitiveRetentionDays(): Promise<number> {
  try {
    const snap = await firestore.collection("systemConfigs").doc("retention").get();
    if (snap.exists) {
      const data = snap.data();
      const val = data?.sensitiveEnvelopeDays;
      if (typeof val === "number" && val >= MIN_SENSITIVE_ENVELOPE_DAYS && val <= MAX_SENSITIVE_ENVELOPE_DAYS) {
        return val;
      }
    }
  } catch (e) {
    captureServerError(e, { stage: "sensitiveEnvelopes.getSensitiveRetentionDays" });
  }
  return DEFAULT_SENSITIVE_ENVELOPE_DAYS;
}

export async function purgeTransferredEnvelopes(customDays?: number): Promise<number> {
  let purgedCount = 0;
  const eligibleStatuses = new Set(["submitted-to-hq", "hq-transferred"]);
  const sensitiveEnvelopeDays = customDays ?? (await getSensitiveRetentionDays());
  const now = Date.now();
  const thresholdMs = sensitiveEnvelopeDays * 24 * 60 * 60 * 1000;
  let lastEnvelopeDoc: any = null;

  for (let round = 0; round < 10; round++) {
    let q: any = firestore.collection("sensitiveEnvelopes").orderBy(FieldPath.documentId(), "asc");
    if (lastEnvelopeDoc) {
      q = q.startAfter(lastEnvelopeDoc);
    }
    const snap = await q.limit(100).get();
    if (!snap || !snap.docs || snap.docs.length === 0) break;

    const refs = snap.docs.map((d: any) => firestore.collection("consultationRequests").doc(d.id));
    let leadDocs: any[] = [];
    try {
      leadDocs = typeof (firestore as any).getAll === "function" ? await (firestore as any).getAll(...refs) : await Promise.all(refs.map((r: any) => r.get()));
    } catch {
      leadDocs = await Promise.all(refs.map((r: any) => r.get()));
    }
    const leadMap = new Map<string, any>(leadDocs.filter((d: any) => d.exists).map((d: any) => [d.id, d.data()]));

    for (const doc of snap.docs) {
      const consultationId = doc.id;
      try {
        const leadData = leadMap.get(consultationId);
        if (!leadData) continue;

        const isEligible = eligibleStatuses.has(leadData.status) || eligibleStatuses.has(leadData.leadStage);
        if (!isEligible) continue;

        const rawSubmittedAt = leadData.submittedToHqAt || leadData.hqTransferredAt;
        if (!rawSubmittedAt) {
          console.warn(`[sensitiveEnvelopes] Missing submittedToHqAt for ${consultationId}, skipping purge`);
          continue;
        }

        const submittedTime = typeof rawSubmittedAt?.toDate === "function"
          ? rawSubmittedAt.toDate().getTime()
          : rawSubmittedAt instanceof Date
          ? rawSubmittedAt.getTime()
          : new Date(rawSubmittedAt).getTime();

        if (isNaN(submittedTime)) {
          console.warn(`[sensitiveEnvelopes] Invalid submittedToHqAt for ${consultationId}`);
          continue;
        }

        if (submittedTime + thresholdMs <= now) {
          await doc.ref.delete();
          await firestore.collection("auditLogs").add({
            action: "sensitive_envelope_delete",
            targetType: "consultation",
            targetId: consultationId,
            reason: "hq_transferred_auto",
            createdAt: Timestamp.now(),
          }).catch((e) => captureServerError(e, { stage: "sensitiveEnvelopes.autoDeleteAudit" }));
          purgedCount++;
        }
      } catch (e) {
        captureServerError(e, { stage: "sensitiveEnvelopes.purgeRound" });
      }
    }

    lastEnvelopeDoc = snap.docs[snap.docs.length - 1];
    if (snap.docs.length < 100) break;
  }

  return purgedCount;
}

export async function cleanupStaleSensitiveEnvelopes(): Promise<number> {
  const now = Timestamp.now();
  let totalPurged = 0;

  const snap = await firestore
    .collection("sensitiveEnvelopes")
    .where("expiresAt", "<=", now)
    .get();

  if (snap && snap.docs && snap.docs.length > 0) {
    const batch = firestore.batch();
    snap.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
    totalPurged += snap.size;
  }

  const transferredPurged = await purgeTransferredEnvelopes();
  totalPurged += transferredPurged;

  return totalPurged;
}

