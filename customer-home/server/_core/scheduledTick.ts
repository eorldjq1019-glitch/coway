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
        const rawPublishAt = item.publishAt;
        const publishAt = rawPublishAt?.toDate ? rawPublishAt.toDate() : new Date(rawPublishAt);
        return publishAt.getTime() <= now.getTime();
      })
      .sort((a, b) => {
        const aTime = (a.publishAt?.toDate ? a.publishAt.toDate() : new Date(a.publishAt)).getTime();
        const bTime = (b.publishAt?.toDate ? b.publishAt.toDate() : new Date(b.publishAt)).getTime();
        return aTime - bTime;
      });

    for (const item of dueItems) {
      const taskUid = item.taskUid || item.id;
      // Concurrency lock: verify item is still "scheduled" before proceeding
      const current = await getScheduledPublicationByTaskUid(taskUid);
      if (!current || current.status !== "scheduled") {
        continue;
      }
      await updateScheduledPublicationStatus(taskUid, "running" as any);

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
