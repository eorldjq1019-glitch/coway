import { firestore } from "./firestore.js";
import { FieldValue } from "firebase-admin/firestore";

export interface StaleRecoveryResult {
  recovered: number;
  failed: number;
  checked: number;
}

const STALE_TIMEOUT_MS = 15 * 60 * 1000;

function parseTimestamp(raw: any): Date | null {
  if (!raw) return null;
  if (raw instanceof Date) return isNaN(raw.getTime()) ? null : raw;
  if (typeof raw.toDate === "function") {
    try {
      const d = raw.toDate();
      return isNaN(d.getTime()) ? null : d;
    } catch {
      return null;
    }
  }
  const d = new Date(raw);
  return isNaN(d.getTime()) ? null : d;
}

export async function recoverStaleRunningPublications(
  now = new Date()
): Promise<StaleRecoveryResult> {
  let recovered = 0;
  let failed = 0;

  const snap = await firestore
    .collection("scheduledPublications")
    .where("status", "==", "running")
    .limit(50)
    .get();

  if (!snap || snap.empty) {
    return { recovered: 0, failed: 0, checked: 0 };
  }

  for (const doc of snap.docs) {
    const data = doc.data() || {};
    const startTime = parseTimestamp(data.runningSince ?? data.updatedAt);
    if (startTime && now.getTime() - startTime.getTime() < STALE_TIMEOUT_MS) {
      continue;
    }

    try {
      await firestore.runTransaction(async (tx) => {
        const freshSnap = await tx.get(doc.ref);
        if (!freshSnap.exists) return;
        const fresh = freshSnap.data() || {};
        if (fresh.status !== "running") return;

        const freshStart = parseTimestamp(fresh.runningSince ?? fresh.updatedAt);
        if (freshStart && now.getTime() - freshStart.getTime() < STALE_TIMEOUT_MS) {
          return;
        }

        const attempts = (Number(fresh.attempts) || 0) + 1;
        if (attempts > 3) {
          tx.update(doc.ref, {
            status: "failed",
            attempts,
            updatedAt: now,
            errorMessage: "stale_running_exceeded_max_attempts",
          });
          failed++;
        } else {
          tx.update(doc.ref, {
            status: "scheduled",
            attempts,
            updatedAt: now,
            runToken: FieldValue.delete(),
          });
          recovered++;
        }
      });
    } catch (err) {
      console.error(`[publicationRecovery] failed to recover doc ${doc.id}:`, err);
    }
  }

  return { recovered, failed, checked: snap.docs.length };
}
