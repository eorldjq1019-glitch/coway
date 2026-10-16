import crypto from "crypto";
import { firestore } from "./firestore.js";
import {
  createAuditLog,
  upsertSceneProductOrders,
} from "../db.js";
import { recoverStaleRunningPublications } from "./publicationRecovery.js";
import { captureServerError } from "./monitoring.js";

export async function updatePublicationStatusWithRunToken(
  taskUid: string,
  status: "completed" | "failed",
  runToken: string,
  errorMessage?: string
): Promise<boolean> {
  if (!runToken) return false;
  const snap = await firestore
    .collection("scheduledPublications")
    .where("taskUid", "==", taskUid)
    .limit(1)
    .get();
  if (!snap || snap.empty) return false;
  const docRef = snap.docs[0].ref;

  return await firestore.runTransaction(async (tx) => {
    const docSnap = await tx.get(docRef);
    if (!docSnap?.exists) return false;
    const data = docSnap.data();
    if (data?.runToken !== runToken) {
      console.warn(`[scheduledTick] runToken mismatch for task ${taskUid}`);
      return false;
    }
    const updateData: Record<string, any> = {
      status,
      updatedAt: new Date(),
    };
    if (errorMessage) {
      updateData.errorMessage = errorMessage;
    }
    tx.update(docRef, updateData);
    return true;
  });
}

export async function executeScenePublication(publication: {
  taskUid: string;
  sceneId: string;
  productIds: string[];
  createdBy: string;
  runToken?: string;
}): Promise<void> {
  const productIds = Array.isArray(publication.productIds) ? publication.productIds : [];
  await upsertSceneProductOrders(
    productIds.map((productId, index) => ({
      sceneId: publication.sceneId,
      productId,
      sortOrder: index,
      status: "published" as const,
      updatedBy: publication.createdBy,
    }))
  );

  if (publication.runToken) {
    await updatePublicationStatusWithRunToken(publication.taskUid, "completed", publication.runToken);
  }

  try {
    await createAuditLog({
      actorId: publication.createdBy,
      action: "publication.execute",
      entityType: "scene",
      entityId: publication.sceneId,
      afterJson: { taskUid: publication.taskUid, productIds },
    });
  } catch (auditErr) {
    console.error(`[scheduledTick] auditLog failed for publication ${publication.taskUid}:`, auditErr);
  }
}

export function toDate(raw: any): Date | null {
  if (!raw) return null;
  if (raw instanceof Date) return isNaN(raw.getTime()) ? null : raw;
  if (raw?.toDate) {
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

export async function runDuePublications(now = new Date()): Promise<{
  processed: string[];
  failed: { id: string; message: string }[];
}> {
  const processed: string[] = [];
  const failed: { id: string; message: string }[] = [];

  try {
    await recoverStaleRunningPublications(now);
  } catch (e) {
    await captureServerError(e, { stage: "runDuePublications.recoverStale" });
  }

  try {
    const snapshot = await firestore
      .collection("scheduledPublications")
      .where("status", "==", "scheduled")
      .get();

    const dueItems = snapshot.docs
      .map((doc) => ({ id: doc.id, ...doc.data() } as any))
      .filter((item) => {
        const publishAt = toDate(item.publishAt);
        if (!publishAt) {
          console.warn(`[scheduledTick] invalid publishAt for task ${item.taskUid || item.id}`);
          return false;
        }
        return publishAt.getTime() <= now.getTime();
      })
      .sort((a, b) => {
        const aTime = toDate(a.publishAt)?.getTime() ?? 0;
        const bTime = toDate(b.publishAt)?.getTime() ?? 0;
        return aTime - bTime;
      });

    for (const item of dueItems) {
      const taskUid = item.taskUid || item.id;
      const runToken = crypto.randomUUID();
      let claimed = false;

      try {
        const col = firestore.collection("scheduledPublications");
        const snap = await col.where("taskUid", "==", taskUid).limit(1).get();
        if (!snap.empty) {
          const docRef = snap.docs[0].ref;
          await firestore.runTransaction(async (tx) => {
            const docSnap = await tx.get(docRef);
            if (docSnap?.exists && docSnap.data()?.status === "scheduled") {
              tx.update(docRef, {
                status: "running",
                runToken,
                runningSince: now,
              });
              claimed = true;
            } else {
              claimed = false;
            }
          });
        }

        if (!claimed) continue;

        await executeScenePublication({
          taskUid,
          sceneId: item.sceneId,
          productIds: item.productIds || [],
          createdBy: item.createdBy || "system-demand",
          runToken,
        });
        processed.push(item.sceneId);
      } catch (err: any) {
        const message = err?.message || String(err);
        console.error(`Failed to execute publication for ${item.sceneId}:`, err);
        if (claimed) {
          try {
            await updatePublicationStatusWithRunToken(taskUid, "failed", runToken, message);
          } catch (updateErr) {
            await captureServerError(updateErr, { stage: "runDuePublications.updateFailedStatus", taskUid });
          }
        }
        failed.push({ id: taskUid, message });
      }
    }
  } catch (error: any) {
    console.error("runDuePublications error:", error);
    await captureServerError(error, { stage: "runDuePublications.batch" });
  }

  return { processed, failed };
}

