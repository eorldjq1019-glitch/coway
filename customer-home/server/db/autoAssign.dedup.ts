import { FieldValue } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { captureServerError } from "../_core/monitoring.js";
import { ymdKst } from "../../shared/kst.js";
import { normalizePhoneKr } from "../../shared/phoneNormalize.js";
import { computePhoneHash, decryptLeadField } from "./leadCrypto.js";

export async function findLegacyLeadIdOutsideTx(
  phoneNorm: string,
  thirtyDaysAgo: Date,
  isPersonForm: boolean = true
): Promise<string | null> {
  try {
    const snap = await firestore
      .collection("consultationRequests")
      .where("createdAt", ">=", thirtyDaysAgo)
      .orderBy("createdAt", "desc")
      .limit(500)
      .get();
    for (const d of snap?.docs || []) {
      const data = d.data();
      const docPhone = data?.phone;
      if (docPhone && normalizePhoneKr(decryptLeadField(docPhone)) === phoneNorm) {
        if (!isPersonForm) {
          if (data?.source === "agent") return d.id;
        } else {
          const isAgentPendingOrExpired = data?.source === "agent" && (data?.status === "agent_pending_confirmation" || data?.status === "expired");
          if (!isAgentPendingOrExpired) return d.id;
        }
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
  legacyDocId?: string | null,
  source?: string | { source?: string } | boolean
) {
  const isAgent = typeof source === "object" ? source?.source === "agent" : source === "agent";
  const isPersonForm = typeof source === "boolean" ? source : !isAgent;

  let guardFiltered = false;
  const snap = await tx.get(guardRef);
  const exId = snap?.exists ? snap.data()?.consultationId || snap.data()?.docId : null;
  if (exId) {
    const cRef = firestore.collection("consultationRequests").doc(exId);
    const cSnap = await tx.get(cRef);
    if (cSnap?.exists) {
      const cData = cSnap.data();
      const isMatch = isAgent
        ? cData?.source === "agent"
        : !(cData?.source === "agent" && (cData?.status === "agent_pending_confirmation" || cData?.status === "expired"));

      if (isMatch) {
        tx.update(cRef, {
          reopenedAt: now,
          reopenCount: FieldValue.increment(1),
          reapplyCount: FieldValue.increment(1),
          duplicateOf: exId,
        });
        return { isDuplicate: true, docId: exId };
      } else {
        guardFiltered = true;
      }
    }
  }

  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000);
  const normSnap = await tx.get(
    firestore
      .collection("consultationRequests")
      .where("phoneHash", "==", phoneHash)
      .where("createdAt", ">=", thirtyDaysAgo)
      .limit(10)
  );

  let doc: any = null;
  for (const d of normSnap?.docs || []) {
    const dData = d.data();
    const isMatch = isAgent
      ? dData?.source === "agent"
      : !(dData?.source === "agent" && (dData?.status === "agent_pending_confirmation" || dData?.status === "expired"));
    if (isMatch) {
      doc = d;
      break;
    }
  }

  if (!doc && legacyDocId) {
    const legSnap = await tx.get(firestore.collection("consultationRequests").doc(legacyDocId));
    if (legSnap?.exists) {
      const legData = legSnap.data();
      const isMatch = isAgent
        ? legData?.source === "agent"
        : !(legData?.source === "agent" && (legData?.status === "agent_pending_confirmation" || legData?.status === "expired"));
      if (isMatch) {
        doc = legSnap;
      }
    }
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

  return { isDuplicate: false, guardFiltered };
}

export async function checkDuplicateLead(
  phone: string,
  now: Date,
  consultationId?: string,
  source?: string
): Promise<{ isDuplicate: boolean; docId?: string; reapplyCount?: number }> {
  try {
    const phoneNorm = normalizePhoneKr(phone);
    if (!phoneNorm) return { isDuplicate: false };
    const phoneHash = computePhoneHash(phoneNorm);
    const dateKey = ymdKst(now);
    const guardRef = firestore.collection("leadGuards").doc(`${phoneHash}_${dateKey}`);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000);
    const legacyDocId = await findLegacyLeadIdOutsideTx(phoneNorm, thirtyDaysAgo, source !== "agent");

    return await firestore.runTransaction(async (tx) => {
      const res = await findDuplicateInTx(tx, phoneHash, phoneNorm, now, guardRef, legacyDocId, source);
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
