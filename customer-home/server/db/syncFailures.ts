import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { captureServerError } from "../_core/monitoring.js";
import { isSupabaseConfigured, getSupabaseClient } from "../_core/supabase.js";
import { buildConsultationSyncPayload } from "../../shared/syncPayload.js";
import { decryptLeadField, maskDisplayName } from "./leadCrypto.js";
import { maskPhoneNumber } from "../../shared/pii.js";

export interface SyncFailureDoc {
  stage: string;
  consultationId: string;
  message: string;
  attempts?: number;
  lastAttemptAt?: Timestamp | Date;
  nextRetryAt?: Timestamp | Date;
  createdAt: Timestamp | Date;
}

export async function recordSyncFailure(input: {
  stage: string;
  consultationId: string;
  message: string;
}): Promise<void> {
  try {
    await firestore.collection("sync_failures").add({
      ...input,
      attempts: 0,
      nextRetryAt: new Date(Date.now() + 3600_000),
      createdAt: new Date(),
    });
  } catch (err) {
    captureServerError(err, {
      context: "recordSyncFailure",
      stage: input.stage,
      consultationId: input.consultationId,
    });
  }
}

const BACKOFF_INTERVALS_MS = [
  3600 * 1000,      // 1h
  4 * 3600 * 1000,  // 4h
  24 * 3600 * 1000, // 24h
];

export async function retrySyncFailures(limit = 50): Promise<{ retried: number; succeeded: number; failed: number }> {
  let retried = 0;
  let succeeded = 0;
  let failed = 0;

  try {
    const now = new Date();
    const snap = await firestore
      .collection("sync_failures")
      .where("stage", "==", "supabaseSync")
      .limit(limit)
      .get();

    if (snap.empty) return { retried: 0, succeeded: 0, failed: 0 };

    for (const doc of snap.docs) {
      const data = doc.data();
      const attempts = data.attempts || 0;
      if (attempts >= 5) {
        continue;
      }

      const nextRetryAt = data.nextRetryAt?.toDate ? data.nextRetryAt.toDate() : (data.nextRetryAt ? new Date(data.nextRetryAt) : null);
      if (nextRetryAt && nextRetryAt.getTime() > now.getTime()) {
        continue;
      }

      retried++;

      try {
        if (!isSupabaseConfigured()) {
          throw new Error("Supabase is not configured");
        }

        const consultDoc = await firestore.collection("consultationRequests").doc(data.consultationId).get();
        if (!consultDoc.exists) {
          await doc.ref.delete();
          succeeded++;
          continue;
        }

        const consult = consultDoc.data() || {};
        const syncInput = {
          ...consult,
          name: typeof consult.name === "string" && consult.name ? maskDisplayName(decryptLeadField(consult.name, false)) : consult.name,
          phone: typeof consult.phone === "string" && consult.phone ? maskPhoneNumber(decryptLeadField(consult.phone, false)) : consult.phone,
          email: typeof consult.email === "string" ? decryptLeadField(consult.email, false) : consult.email,
        };
        const syncResult = buildConsultationSyncPayload(data.consultationId, syncInput);

        if (!syncResult.ok) {
          await doc.ref.update({
            lastError: syncResult.reason,
            lastAttemptAt: Timestamp.fromDate(now),
          });
          continue;
        }

        const sb = getSupabaseClient();
        const { error: sbErr } = await sb.from("consultation_leads").upsert(syncResult.payload);
        if (sbErr) throw sbErr;

        await doc.ref.delete();
        succeeded++;
      } catch (err: any) {
        failed++;
        captureServerError(err, { stage: "retrySyncFailures", consultationId: data.consultationId });
        const nextAttempts = attempts + 1;
        const intervalMs = BACKOFF_INTERVALS_MS[Math.min(nextAttempts - 1, BACKOFF_INTERVALS_MS.length - 1)];
        await doc.ref.update({
          attempts: nextAttempts,
          lastAttemptAt: Timestamp.fromDate(now),
          nextRetryAt: Timestamp.fromDate(new Date(now.getTime() + intervalMs)),
          lastError: err?.message || String(err),
        });
      }
    }
  } catch (err: any) {
    captureServerError(err, { stage: "retrySyncFailures.batch" });
  }

  return { retried, succeeded, failed };
}
