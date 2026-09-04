import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { captureServerError } from "../_core/monitoring.js";
import { isSupabaseConfigured, getSupabaseClient } from "../_core/supabase.js";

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
        const sb = getSupabaseClient();
        await sb.from("consultation_leads").upsert({
          id: String(data.consultationId),
          name: consult.name || "***",
          phone: consult.phone || "010-0000-0000",
          email: consult.email ?? null,
          preferred_at: consult.preferredAt?.toDate ? consult.preferredAt.toDate().toISOString() : new Date().toISOString(),
          monthly_total: consult.planJson?.monthlyTotal || 0,
          term: consult.planJson?.term ?? "5년",
          product_count: consult.planJson?.productIds?.length || 0,
          channel: consult.preferredChannel || "phone",
          created_at: consult.createdAt?.toDate ? consult.createdAt.toDate().toISOString() : new Date().toISOString(),
        });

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
