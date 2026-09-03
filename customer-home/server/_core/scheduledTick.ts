import type { Request, Response } from "express";
import { firestore } from "./firestore.js";
import {
  createAuditLog,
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

export async function handleScheduledTick(req: Request, res: Response) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return res.status(503).json({ error: "CRON_SECRET is not configured on server" });
  }

  const authHeader = req.headers.authorization;
  if (authHeader !== `Bearer ${cronSecret}`) {
    return res.status(401).json({ error: "Unauthorized cron tick request" });
  }

  try {
    const now = new Date();
    const snapshot = await firestore
      .collection("scheduledPublications")
      .where("status", "==", "scheduled")
      .get();

    const dueItems = snapshot.docs
      .map((doc) => ({ id: doc.id, ...doc.data() } as any))
      .filter((item) => {
        const publishAt = item.publishAt?.toDate ? item.publishAt.toDate() : new Date(item.publishAt);
        return publishAt <= now;
      })
      .sort((a, b) => {
        const aTime = (a.publishAt?.toDate ? a.publishAt.toDate() : new Date(a.publishAt)).getTime();
        const bTime = (b.publishAt?.toDate ? b.publishAt.toDate() : new Date(b.publishAt)).getTime();
        return aTime - bTime;
      });

    const publishedScenes: string[] = [];
    for (const item of dueItems) {
      try {
        await executeScenePublication({
          taskUid: item.taskUid || item.id,
          sceneId: item.sceneId,
          productIds: item.productIds || [],
          createdBy: item.createdBy || "system-cron",
        });
        publishedScenes.push(item.sceneId);
      } catch (err) {
        console.error(`Failed to publish scheduled scene ${item.sceneId}:`, err);
        await updateScheduledPublicationStatus(item.taskUid || item.id, "failed");
      }
    }

    return res.json({
      ok: true,
      tickAt: now.toISOString(),
      processedCount: dueItems.length,
      publishedScenes,
    });
  } catch (error: any) {
    console.error("Scheduled tick execution error:", error);
    return res.status(500).json({ error: error.message || "Failed to execute tick" });
  }
}
