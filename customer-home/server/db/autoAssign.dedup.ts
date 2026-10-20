import { FieldValue } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { captureServerError } from "../_core/monitoring.js";
import { ymdKst } from "../../shared/kst.js";
import { normalizePhoneKr } from "../../shared/phoneNormalize.js";
import { computePhoneHash, decryptLeadField } from "./leadCrypto.js";

export function leadKind(source: unknown): "partner" | "customer" {
  return source === "partner_application" ? "partner" : "customer";
}

function isDocMatch(data: any, source: unknown, isAgent: boolean): boolean {
  if (leadKind(data?.source) !== leadKind(source)) return false;
  return isAgent
    ? data?.source === "agent"
    : !(data?.source === "agent" && (data?.status === "agent_pending_confirmation" || data?.status === "expired"));
}

export async function findLegacyLeadIdOutsideTx(
  phoneNorm: string,
  thirtyDaysAgo: Date,
  isPersonFormOrSource: boolean | unknown = true,
  sourceArg?: unknown
): Promise<string | null> {
  const isPerson = typeof isPersonFormOrSource === "boolean" ? isPersonFormOrSource : isPersonFormOrSource !== "agent";
  const source = sourceArg !== undefined ? sourceArg : (typeof isPersonFormOrSource !== "boolean" ? isPersonFormOrSource : undefined);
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
        if (leadKind(data?.source) !== leadKind(source)) continue;
        if (!isPerson) {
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
  source?: string | { source?: string } | boolean | unknown
) {
  const isAgent = typeof source === "object" && source !== null ? (source as any)?.source === "agent" : source === "agent";
  const isPersonForm = typeof source === "boolean" ? source : !isAgent;

  let guardFiltered = false;
  const snap = await tx.get(guardRef);
  const exId = snap?.exists ? snap.data()?.consultationId || snap.data()?.docId : null;
  if (exId) {
    const cRef = firestore.collection("consultationRequests").doc(exId);
    const cSnap = await tx.get(cRef);
    if (cSnap?.exists) {
      const cData = cSnap.data();
      if (isDocMatch(cData, source, isAgent)) {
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
    if (isDocMatch(d.data(), source, isAgent)) {
      doc = d;
      break;
    }
  }

  if (!doc && legacyDocId) {
    const legSnap = await tx.get(firestore.collection("consultationRequests").doc(legacyDocId));
    if (legSnap?.exists && isDocMatch(legSnap.data(), source, isAgent)) {
      doc = legSnap;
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
  source?: string | Record<string, unknown>
): Promise<{ isDuplicate: boolean; docId?: string; reapplyCount?: number }> {
  try {
    const phoneNorm = normalizePhoneKr(phone);
    if (!phoneNorm) return { isDuplicate: false };
    const phoneHash = computePhoneHash(phoneNorm);
    const dateKey = ymdKst(now);
    const guardRef = firestore.collection("leadGuards").doc(`${phoneHash}_${dateKey}`);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000);
    const legacyDocId = await findLegacyLeadIdOutsideTx(phoneNorm, thirtyDaysAgo, source !== "agent", source);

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
