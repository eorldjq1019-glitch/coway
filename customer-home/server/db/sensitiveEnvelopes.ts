import { firestore } from "../_core/firestore.js";
import { Timestamp } from "firebase-admin/firestore";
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

export async function purgeTransferredEnvelopes(): Promise<number> {
  let purgedCount = 0;
  const eligibleStatuses = new Set(["submitted-to-hq", "hq-transferred"]);

  for (let round = 0; round < 10; round++) {
    const snap = await firestore
      .collection("sensitiveEnvelopes")
      .limit(100)
      .get();

    if (!snap || !snap.docs || snap.docs.length === 0) break;

    let deletedInRound = 0;
    for (const doc of snap.docs) {
      const consultationId = doc.id;
      try {
        const leadSnap = await firestore.collection("consultationRequests").doc(consultationId).get();
        if (!leadSnap.exists) continue;
        const leadData = leadSnap.data() as any;
        const isEligible = eligibleStatuses.has(leadData.status) || eligibleStatuses.has(leadData.leadStage);
        if (isEligible) {
          await doc.ref.delete();
          await firestore.collection("auditLogs").add({
            action: "sensitive_envelope_delete",
            targetType: "consultation",
            targetId: consultationId,
            reason: "hq_transferred_auto",
            createdAt: Timestamp.now(),
          }).catch((e) => {
            captureServerError(e, { stage: "sensitiveEnvelopes.autoDeleteAudit" });
          });
          deletedInRound++;
          purgedCount++;
        }
      } catch (e) {
        captureServerError(e, { stage: "sensitiveEnvelopes.purgeRound" });
      }
    }

    if (deletedInRound === 0 || snap.docs.length < 100) break;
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

