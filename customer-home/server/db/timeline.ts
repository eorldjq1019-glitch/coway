import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { createAuditLog } from "../db.js";
import { captureServerError } from "../_core/monitoring.js";
import { assertTransition } from "../../shared/leadStage.js";
import { contractedAtPatch } from "../../shared/contractedAt.js";
import { txAuditLog } from "./txAudit.js";

export { scheduleLeadCallback } from "./timelineCallback.js";

export interface TimelineActivity {
  id: string;
  consultationId: string;
  type: string;
  actorId: string;
  actorName: string;
  note: string;
  metadata?: Record<string, unknown> | null;
  createdAt: Date;
}

export async function addTimelineActivity(params: {
  consultationId: string;
  type: string;
  note: string;
  actorId: string;
  actorName?: string | null;
  metadata?: Record<string, unknown> | null;
  newStage?: string;
}): Promise<string> {
  const now = new Date();

  if (params.newStage) {
    const newStage = params.newStage;
    const consultDocRef = firestore
      .collection("consultationRequests")
      .doc(params.consultationId);
    const actRef = consultDocRef.collection("activities").doc();

    await firestore.runTransaction(async (tx) => {
      const currentDoc = await tx.get(consultDocRef);
      const fromStage = currentDoc?.data?.()?.leadStage || "new";
      assertTransition(fromStage, newStage);

      tx.create(actRef, {
        consultationId: params.consultationId,
        type: params.type,
        note: params.note,
        actorId: params.actorId,
        actorName: params.actorName || "상담원",
        newStage,
        metadata: params.metadata || null,
        createdAt: Timestamp.fromDate(now),
      });

      tx.set(
        consultDocRef,
        {
          leadStage: newStage,
          updatedAt: Timestamp.fromDate(now),
          lastActivityAt: Timestamp.fromDate(now),
          ...contractedAtPatch(fromStage, newStage, currentDoc?.data?.()?.contractedAt, Timestamp.fromDate(now)),
        },
        { merge: true }
      );

      txAuditLog(tx, `${params.consultationId}_${actRef.id}_stage`, {
        actorId: params.actorId,
        action: "timeline.activity_added",
        entityType: "consultation",
        entityId: params.consultationId,
        afterJson: {
          type: params.type,
          note: params.note,
          stage: params.newStage,
          timestamp: now.toISOString(),
        },
        createdAt: now,
      });
    });

    return actRef.id;
  }

  const docRef = await firestore
    .collection("consultationRequests")
    .doc(params.consultationId)
    .collection("activities")
    .add({
      consultationId: params.consultationId,
      type: params.type,
      note: params.note,
      actorId: params.actorId,
      actorName: params.actorName || "상담원",
      newStage: null,
      metadata: params.metadata || null,
      createdAt: Timestamp.fromDate(now),
    });

  await createAuditLog({
    actorId: params.actorId,
    action: "timeline.activity_added",
    entityType: "consultation",
    entityId: params.consultationId,
    afterJson: {
      type: params.type,
      note: params.note,
      stage: null,
      timestamp: now.toISOString(),
    },
  }).catch((e) => {
    captureServerError(e, { stage: "timeline.activityAudit" });
  });

  return docRef.id;
}

export async function getTimelineActivities(consultationId: string): Promise<TimelineActivity[]> {
  try {
    const snap = await firestore
      .collection("consultationRequests")
      .doc(consultationId)
      .collection("activities")
      .orderBy("createdAt", "desc")
      .limit(50)
      .get();

    return snap.docs.map((d) => {
      const data = d.data();
      const rawDate = data.createdAt;
      const createdAt = rawDate?.toDate ? rawDate.toDate() : rawDate ? new Date(rawDate) : new Date();
      return {
        id: d.id,
        consultationId: data.consultationId || consultationId,
        type: data.type || "note",
        actorId: data.actorId || "system",
        actorName: data.actorName || "상담원",
        note: data.note || "",
        metadata: data.metadata || null,
        createdAt,
      };
    });
  } catch (e) {
    captureServerError(e, { stage: "timeline.getActivities" });
    return [];
  }
}
