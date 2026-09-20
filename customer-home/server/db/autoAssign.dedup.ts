import { FieldValue } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { captureServerError } from "../_core/monitoring.js";
import { ymdKst } from "../../shared/kst.js";
import { normalizePhoneKr } from "../../shared/phoneNormalize.js";
import { computePhoneHash, decryptLeadField } from "./leadCrypto.js";

export async function findLegacyLeadIdOutsideTx(
  phoneNorm: string,
  thirtyDaysAgo: Date
): Promise<string | null> {
  try {
    const snap = await firestore
      .collection("consultationRequests")
      .where("createdAt", ">=", thirtyDaysAgo)
      .orderBy("createdAt", "desc")
      .limit(500)
      .get();
    for (const d of snap?.docs || []) {
      const docPhone = d.data()?.phone;
      if (docPhone && normalizePhoneKr(decryptLeadField(docPhone)) === phoneNorm) {
        return d.id;
      }
    }
  } catch (e) {
    captureServerError(e, { stage: "autoAssign.legacyScan" });
  }
  return null;
}

export async function findDuplicateInTx(
  tx: any,
  phoneHash: string,
  phoneNorm: string,
  now: Date,
  guardRef: any,
  legacyDocId?: string | null
) {
  const snap = await tx.get(guardRef);
  const exId = snap?.exists ? snap.data()?.consultationId || snap.data()?.docId : null;
  if (exId) {
    const cRef = firestore.collection("consultationRequests").doc(exId);
    const cSnap = await tx.get(cRef);
    if (cSnap?.exists) {
      tx.update(cRef, {
        reopenedAt: now,
        reopenCount: FieldValue.increment(1),
        reapplyCount: FieldValue.increment(1),
        duplicateOf: exId,
      });
      return { isDuplicate: true, docId: exId };
    }
  }

  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000);
  const normSnap = await tx.get(
    firestore
      .collection("consultationRequests")
      .where("phoneHash", "==", phoneHash)
      .where("createdAt", ">=", thirtyDaysAgo)
      .limit(1)
  );

  let doc: any = normSnap?.docs && !normSnap.empty ? normSnap.docs[0] : null;
  if (!doc && legacyDocId) {
    const legSnap = await tx.get(firestore.collection("consultationRequests").doc(legacyDocId));
    if (legSnap?.exists) doc = legSnap;
  }

  if (doc) {
    tx.update(doc.ref, {
      reopenedAt: now,
      reopenCount: FieldValue.increment(1),
      reapplyCount: FieldValue.increment(1),
      duplicateOf: doc.id,
    });
    tx.set(guardRef, {
      phoneHash,
      dateKey: ymdKst(now),
      consultationId: doc.id,
      docId: doc.id,
      createdAt: now,
    });
    return { isDuplicate: true, docId: doc.id };
  }

  return { isDuplicate: false };
}

export async function checkDuplicateLead(
  phone: string,
  now: Date,
  consultationId?: string
): Promise<{ isDuplicate: boolean; docId?: string; reapplyCount?: number }> {
  try {
    const phoneNorm = normalizePhoneKr(phone);
    if (!phoneNorm) return { isDuplicate: false };
    const phoneHash = computePhoneHash(phoneNorm);
    const dateKey = ymdKst(now);
    const guardRef = firestore.collection("leadGuards").doc(`${phoneHash}_${dateKey}`);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000);
    const legacyDocId = await findLegacyLeadIdOutsideTx(phoneNorm, thirtyDaysAgo);

    return await firestore.runTransaction(async (tx) => {
      const res = await findDuplicateInTx(tx, phoneHash, phoneNorm, now, guardRef, legacyDocId);
      if (res.isDuplicate) return res;
      if (consultationId) {
        tx.set(guardRef, {
          phoneHash,
          dateKey,
          consultationId,
          docId: consultationId,
          createdAt: now,
        });
      }
      return { isDuplicate: false };
    });
  } catch (e) {
    captureServerError(e, { stage: "autoAssign.checkDuplicate" });
  }
  return { isDuplicate: false };
}

export async function recordLeadGuard(
  phone: string,
  consultationId: string,
  now: Date = new Date()
): Promise<void> {
  const phoneNorm = normalizePhoneKr(phone);
  if (phoneNorm && consultationId) {
    const phoneHash = computePhoneHash(phoneNorm);
    const dateKey = ymdKst(now);
    await firestore.collection("leadGuards").doc(`${phoneHash}_${dateKey}`).set(
      { phoneHash, dateKey, consultationId, docId: consultationId, createdAt: now },
      { merge: true }
    );
  }
}
