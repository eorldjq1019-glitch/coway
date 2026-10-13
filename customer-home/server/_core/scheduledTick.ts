import { firestore } from "./firestore.js";
import {
  createAuditLog,
  getScheduledPublicationByTaskUid,
  updateScheduledPublicationStatus,
  upsertSceneProductOrders,
} from "../db.js";

export async function executeScenePublication(publication: {
  taskUid: string;
  sceneId: string;
  productIds: string[];
  createdBy: string;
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
  await updateScheduledPublicationStatus(publication.taskUid, "completed");
  await createAuditLog({
    actorId: publication.createdBy,
    action: "publication.execute",
    entityType: "scene",
    entityId: publication.sceneId,
    afterJson: { taskUid: publication.taskUid, productIds },
  });
}

export function toDate(raw: any): Date | null {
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

export async function runDuePublications(now = new Date()): Promise<{
  processed: string[];
  failed: { id: string; message: string }[];
}> {
  const processed: string[] = [];
  const failed: { id: string; message: string }[] = [];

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
      // Transaction CAS when supported
      let claimed: boolean | null = null;
      if (typeof firestore.runTransaction === "function") {
        try {
          const col = firestore.collection("scheduledPublications");
          if (typeof col.where === "function") {
            const snap = await col.where("taskUid", "==", taskUid).limit(1).get();
            if (!snap.empty) {
              await firestore.runTransaction(async (tx) => {
                const docSnap = await tx.get(snap.docs[0].ref);
                if (docSnap.exists && docSnap.data()?.status === "scheduled") {
                  tx.update(snap.docs[0].ref, { status: "running" });
                  claimed = true;
                } else {
                  claimed = false;
                }
              });
            }
          }
        } catch {
          // fallback if partial mock
        }
      }

      // Concurrency lock: verify item is still "scheduled" before proceeding
      if (claimed === false) continue;
      if (claimed === null) {
        const current = await getScheduledPublicationByTaskUid(taskUid);
        if (!current || current.status !== "scheduled") {
          continue;
        }
        await updateScheduledPublicationStatus(taskUid, "running" as any);
      }

      try {
        await executeScenePublication({
          taskUid,
          sceneId: item.sceneId,
          productIds: item.productIds || [],
          createdBy: item.createdBy || "system-demand",
        });
        processed.push(item.sceneId);
      } catch (err: any) {
        const message = err?.message || String(err);
        console.error(`Failed to execute publication for ${item.sceneId}:`, err);
        await updateScheduledPublicationStatus(taskUid, "failed");
        failed.push({ id: taskUid, message });
      }
    }
  } catch (error: any) {
    console.error("runDuePublications error:", error);
  }

  return { processed, failed };
}
