import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { captureServerError } from "../_core/monitoring.js";
import { isSupabaseConfigured, getSupabaseClient } from "../_core/supabase.js";
import { buildConsultationSyncPayload } from "../../shared/syncPayload.js";
import { decryptLeadField, maskDisplayName } from "./leadCrypto.js";
import { maskPhoneNumber } from "../../shared/pii.js";
import { acquireCronLease, releaseCronLease } from "./cronLease.js";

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
    const docId = `${input.stage}__${encodeURIComponent(input.consultationId)}`;
    const ref = firestore.collection("sync_failures").doc(docId);
    await firestore.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const nextRetryAt = new Date(Date.now() + 3600_000);
      if (!snap.exists) {
        tx.create(ref, {
          ...input,
          attempts: 0,
          nextRetryAt,
          createdAt: new Date(),
        });
      } else {
        const curData = snap.data() || {};
        const curAttempts = curData.attempts ?? 0;
        const updateData: Record<string, any> = {
          message: input.message,
          nextRetryAt,
          lastAttemptAt: new Date(),
        };
        if (curAttempts >= 5) {
          updateData.attempts = 0;
        }
        tx.update(ref, updateData);
      }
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

export async function retrySyncFailures(limit = 50): Promise<{
  retried: number;
  succeeded: number;
  failed: number;
  lockSkipped?: boolean;
}> {
  const lease = await acquireCronLease("retry-sync", 10 * 60 * 1000);
  if (!lease.ok) {
    return { retried: 0, succeeded: 0, failed: 0, lockSkipped: true };
  }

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
          await doc.ref.delete({ lastUpdateTime: (doc as any).updateTime });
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

        await doc.ref.delete({ lastUpdateTime: (doc as any).updateTime });
        succeeded++;
      } catch (err: any) {
        const isPreconditionFailed =
          err?.code === 9 ||
          err?.code === "FAILED_PRECONDITION" ||
          String(err?.message || err).includes("FAILED_PRECONDITION");
        if (isPreconditionFailed) {
          continue;
        }
        failed++;
        await captureServerError(err, { stage: "retrySyncFailures", consultationId: data.consultationId });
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
  } finally {
    if (lease.ok) {
      try {
        await releaseCronLease("retry-sync", lease.owner);
      } catch (releaseErr) {
        await captureServerError(releaseErr, { stage: "syncFailures.releaseCronLease" });
      }
    }
  }

  return { retried, succeeded, failed };
}
