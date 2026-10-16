import { firestore } from "../_core/firestore.js";
import { isSupabaseConfigured, getSupabaseClient } from "../_core/supabase.js";
import { decryptLeadField } from "./leadCrypto.js";
import { isFirestoreOutageError } from "./degradedLeads.js";
import { captureServerError } from "../_core/monitoring.js";
import {
  reapDeadTasks,
  acquireLeadLock,
  releaseLeadSuccess,
  releaseLeadFailure,
  type LeadStateItem,
} from "./failoverReplayState.js";

export interface ReplayItem extends LeadStateItem {
  payloadEnc?: string;
  ipHash?: string | null;
  source?: string | null;
}

export interface ReplayResult {
  supabasePending: number;
  firestorePending: number;
  replayed: number;
  failed: number;
  skipped: number;
  blocked?: string;
}

export async function replayPendingLeads(options: { limit?: number } = {}): Promise<ReplayResult> {
  const limit = options.limit ?? 50;
  let supabasePending = 0;
  let firestorePending = 0;
  const itemsMap = new Map<string, ReplayItem>();

  await reapDeadTasks();

  if (isSupabaseConfigured()) {
    try {
      const sb = getSupabaseClient();
      const { data, error } = await sb.from("failover_leads").select("*");
      if (!error && Array.isArray(data)) {
        const now = Date.now();
        const pendingRows = data.filter((r: any) => {
          if (r.status !== "pending") return false;
          if (!r.next_attempt_at) return true;
          return new Date(r.next_attempt_at).getTime() <= now;
        }).slice(0, limit);
        supabasePending = pendingRows.length;
        for (const row of pendingRows) {
          const rowId = String(row.id);
          itemsMap.set(rowId, {
            id: rowId,
            payloadEnc: row.payload_enc,
            ipHash: row.ip_hash,
            source: row.source,
            inFirestore: false,
            inSupabase: true,
            attempts: typeof row.attempts === "number" ? row.attempts : 0,
            createdAt: row.created_at,
          });
        }
      }
    } catch (sbErr) {
      captureServerError(sbErr, { stage: "failoverReplay.querySupabase" });
    }
  }

  try {
    const snap = await firestore.collection("degradedLeads").where("status", "==", "pending").limit(limit).get();
    firestorePending = snap.size;
    const now = Date.now();
    for (const doc of snap.docs) {
      const d = doc.data() as any;
      const nextAt = d.nextAttemptAt?.toMillis ? d.nextAttemptAt.toMillis() : (d.nextAttemptAt ? new Date(d.nextAttemptAt).getTime() : 0);
      if (nextAt > 0 && nextAt > now) continue;

      const existing = itemsMap.get(doc.id);
      const createdAtIso = d.createdAt?.toDate ? d.createdAt.toDate().toISOString() : (d.createdAt ? new Date(d.createdAt).toISOString() : new Date().toISOString());

      if (existing) {
        existing.inFirestore = true;
        existing.docRef = doc.ref;
        if (!existing.payloadEnc && d.payloadEnc) existing.payloadEnc = d.payloadEnc;
        if (!existing.ipHash && d.ipHash) existing.ipHash = d.ipHash;
      } else {
        itemsMap.set(doc.id, {
          id: doc.id,
          payloadEnc: d.payloadEnc,
          ipHash: d.ipHash,
          source: d.source,
          inFirestore: true,
          inSupabase: false,
          docRef: doc.ref,
          attempts: typeof d.attempts === "number" ? d.attempts : 0,
          createdAt: createdAtIso,
        });
      }
    }
  } catch (err) {
    if (isFirestoreOutageError(err)) {
      return { supabasePending, firestorePending: 0, replayed: 0, failed: 0, skipped: itemsMap.size };
    }
  }

  const items = Array.from(itemsMap.values()).slice(0, limit);
  let replayed = 0;
  let failed = 0;
  let skipped = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const lockRes = await acquireLeadLock(item);
    if (lockRes.schemaMissing) {
      return { blocked: "schema_missing", supabasePending, firestorePending, replayed, failed, skipped: items.length - i };
    }
    if (!lockRes.ok) {
      skipped++;
      continue;
    }

    try {
      const task = (async () => {
        if (!item.payloadEnc) throw new Error("Missing payloadEnc");
        const payload = JSON.parse(decryptLeadField(item.payloadEnc, true));

        let originalPreferredAt = payload.preferredAt;
        let needsReschedule = false;
        if (payload.preferredAt && new Date(payload.preferredAt).getTime() <= Date.now()) {
          payload.preferredAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
          needsReschedule = true;
        }

        let referralCheckNeeded = false;
        if (payload.referralCode) {
          try {
            const { validateReferralCode } = await import("../db.js");
            const v = await validateReferralCode(payload.referralCode);
            if (!v?.valid) referralCheckNeeded = true;
          } catch {
            referralCheckNeeded = true;
          }
        }

        const { createConsultationCore } = await import("../routers/consultations.js");
        const res = await createConsultationCore({ ...payload, idempotencyKey: item.id, ipHash: item.ipHash ?? payload.ipHash ?? null });
        const consultationId = String(res?.id || item.id);

        try {
          const updateDoc: Record<string, any> = {
            intakeMode: "failover",
            receivedAt: item.createdAt || new Date().toISOString(),
            originalPreferredAt,
            referralCodeAtReceipt: payload.referralCode ?? null,
          };
          if (needsReschedule) updateDoc.needsReschedule = true;
          if (referralCheckNeeded) updateDoc.referralCheckNeeded = true;
          await firestore.collection("consultationRequests").doc(consultationId).set(updateDoc, { merge: true });
        } catch (e) {
          captureServerError(e, { stage: "failoverReplay.consultationUpdate", consultationId });
        }

        await releaseLeadSuccess(item, consultationId);
      })();

      const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error("TIMEOUT_60S")), 60000));
      await Promise.race([task, timeoutPromise]);
      replayed++;
    } catch (err: any) {
      if (isFirestoreOutageError(err)) {
        skipped += items.length - i;
        break;
      }
      failed++;
      await releaseLeadFailure(item, err);
    }
  }

  return { supabasePending, firestorePending, replayed, failed, skipped };
}
