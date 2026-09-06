import { firestore } from "../_core/firestore.js";
import { Timestamp, FieldPath, FieldValue } from "firebase-admin/firestore";
import { encryptSensitiveData, decryptSensitiveData } from "../_core/sensitiveEnvelope.js";
import { captureServerError } from "../_core/monitoring.js";

export const UNATTENDED_ENVELOPE_DAYS = 30; // 접수 전 방치분 정리 (기본 30일)

export async function storeSensitiveEnvelope(consultationId: string, plainText: string): Promise<{ last4: string }> {
  const enc = encryptSensitiveData(plainText);
  await firestore.collection("sensitiveEnvelopes").doc(consultationId).set({
    consultationId, cipherText: enc.cipherText, iv: enc.iv, authTag: enc.authTag, last4: enc.last4,
    createdAt: Timestamp.now(), expiresAt: Timestamp.fromDate(new Date(Date.now() + UNATTENDED_ENVELOPE_DAYS * 24 * 60 * 60 * 1000)),
  });
  return { last4: enc.last4 };
}

export async function revealSensitiveEnvelope(
  consultationId: string,
  actor: { id: string; role: string; name: string }
): Promise<{ plainText: string; last4: string }> {
  const docRef = firestore.collection("sensitiveEnvelopes").doc(consultationId);
  const snap = await docRef.get();
  if (!snap.exists) throw new Error("민감정보 봉투가 존재하지 않거나 이미 삭제되었습니다.");

  const data = snap.data() as any;
  const plainText = decryptSensitiveData({ cipherText: data.cipherText, iv: data.iv, authTag: data.authTag });
  await firestore.collection("auditLogs").add({
    action: "sensitive_envelope_reveal", actorId: actor.id, actorName: actor.name, actorRole: actor.role,
    targetType: "consultation", targetId: consultationId, reason: "코웨이 본사 접수를 위한 계좌번호 1회 열람", createdAt: Timestamp.now(),
  }).catch((e) => captureServerError(e, { stage: "sensitiveEnvelopes.revealAudit" }));

  return { plainText, last4: data.last4 };
}

export async function deleteSensitiveEnvelope(consultationId: string, reason = "hq_submitted"): Promise<boolean> {
  const docRef = firestore.collection("sensitiveEnvelopes").doc(consultationId);
  const snap = await docRef.get();
  if (!snap.exists) return false;
  await docRef.delete();
  await firestore.collection("auditLogs").add({
    action: "sensitive_envelope_delete", targetId: consultationId, reason: `민감정보 봉투 파기 (${reason})`, createdAt: Timestamp.now(),
  }).catch((e) => captureServerError(e, { stage: "sensitiveEnvelopes.deleteAudit" }));
  return true;
}

export async function clearEnvelopeExpiresAt(consultationId: string): Promise<void> {
  const docRef = firestore.collection("sensitiveEnvelopes").doc(consultationId);
  const snap = await docRef.get().catch((e) => { captureServerError(e, { stage: "sensitiveEnvelopes.clearExpiresAt.get" }); return null; });
  if (!snap || !snap.exists) return;
  await docRef.update({ expiresAt: FieldValue.delete() }).catch((e) => captureServerError(e, { stage: "sensitiveEnvelopes.clearExpiresAt" }));
}

export const DEFAULT_SENSITIVE_ENVELOPE_DAYS = 60;
export const MIN_SENSITIVE_ENVELOPE_DAYS = 30;
export const MAX_SENSITIVE_ENVELOPE_DAYS = 90;

export async function getSensitiveRetentionDays(): Promise<number | null> {
  try {
    const snap = await firestore.collection("systemConfigs").doc("retention").get();
    const val = snap.data()?.sensitiveEnvelopeDays;
    return (typeof val === "number" && val >= MIN_SENSITIVE_ENVELOPE_DAYS && val <= MAX_SENSITIVE_ENVELOPE_DAYS) ? val : DEFAULT_SENSITIVE_ENVELOPE_DAYS;
  } catch (e) {
    captureServerError(e, { stage: "sensitiveEnvelopes.getSensitiveRetentionDays" });
    return null;
  }
}

export async function purgeTransferredEnvelopes(customDays?: number): Promise<number> {
  const sensitiveEnvelopeDays = customDays ?? (await getSensitiveRetentionDays());
  if (sensitiveEnvelopeDays === null) {
    console.warn("[sensitiveEnvelopes] Failed to retrieve sensitive retention days, skipping purge");
    return 0;
  }
  let purgedCount = 0;
  const eligibleStatuses = new Set(["submitted-to-hq", "hq-transferred"]);
  const now = Date.now();
  const thresholdMs = sensitiveEnvelopeDays * 24 * 60 * 60 * 1000;
  let lastEnvelopeDoc: any = null;

  for (let round = 0; round < 10; round++) {
    let q: any = firestore.collection("sensitiveEnvelopes").orderBy(FieldPath.documentId(), "asc");
    if (lastEnvelopeDoc) q = q.startAfter(lastEnvelopeDoc);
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
          : rawSubmittedAt instanceof Date ? rawSubmittedAt.getTime() : new Date(rawSubmittedAt).getTime();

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

  const snap = await firestore.collection("sensitiveEnvelopes").where("expiresAt", "<=", now).get();

  if (snap && snap.docs && snap.docs.length > 0) {
    const refs = snap.docs.map((d: any) => firestore.collection("consultationRequests").doc(d.id));
    let leadDocs: any[] = [];
    try {
      leadDocs = typeof (firestore as any).getAll === "function" ? await (firestore as any).getAll(...refs) : await Promise.all(refs.map((r: any) => r.get()));
    } catch {
      leadDocs = await Promise.all(refs.map((r: any) => r.get()));
    }
    const leadMap = new Map<string, any>(leadDocs.filter((d: any) => d.exists).map((d: any) => [d.id, d.data()]));

    const batch = firestore.batch();
    const toDeleteDocs: any[] = [];

    for (const doc of snap.docs) {
      const leadData = leadMap.get(doc.id);
      const isSubmitted = Boolean(leadData && (leadData.submittedToHqAt || leadData.hqTransferredAt || ["submitted-to-hq", "hq-transferred"].includes(leadData.status) || ["submitted-to-hq", "hq-transferred"].includes(leadData.leadStage)));
      if (isSubmitted) {
        batch.update(doc.ref, { expiresAt: FieldValue.delete() });
      } else {
        batch.delete(doc.ref);
        toDeleteDocs.push(doc);
      }
    }
    await batch.commit();
    totalPurged += toDeleteDocs.length;
  }
  return totalPurged + (await purgeTransferredEnvelopes());
}

export async function batchGetSensitiveEnvelopes(consultationIds: string[]): Promise<{
  envelopes: Map<string, { plainText: string; last4: string }>;
  failedIds: string[];
}> {
  const envelopes = new Map<string, { plainText: string; last4: string }>();
  const failedIds: string[] = [];
  if (consultationIds.length === 0) return { envelopes, failedIds };
  const refs = consultationIds.map((id) => firestore.collection("sensitiveEnvelopes").doc(id));
  const snaps = typeof (firestore as any).getAll === "function" ? await (firestore as any).getAll(...refs) : await Promise.all(refs.map((r: any) => r.get()));
  for (const s of snaps) {
    if (!s.exists) continue;
    const d = s.data();
    try {
      envelopes.set(s.id, { plainText: decryptSensitiveData({ cipherText: d.cipherText, iv: d.iv, authTag: d.authTag }), last4: d.last4 });
    } catch {
      failedIds.push(s.id);
    }
  }
  return { envelopes, failedIds };
}
