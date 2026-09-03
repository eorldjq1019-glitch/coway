import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { createAuditLog } from "../db.js";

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
  const activitiesRef = firestore
    .collection("consultationRequests")
    .doc(params.consultationId)
    .collection("activities");

  const docRef = await activitiesRef.add({
    consultationId: params.consultationId,
    type: params.type,
    note: params.note,
    actorId: params.actorId,
    actorName: params.actorName || "상담원",
    metadata: params.metadata || null,
    createdAt: Timestamp.fromDate(now),
  });

  const updatePatch: Record<string, unknown> = {
    updatedAt: Timestamp.fromDate(now),
    lastActivityAt: Timestamp.fromDate(now),
  };
  if (params.newStage) {
    updatePatch.leadStage = params.newStage;
  }

  await firestore
    .collection("consultationRequests")
    .doc(params.consultationId)
    .set(updatePatch, { merge: true });

  // WORM 감사 로그 기록
  await createAuditLog({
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
  }).catch(() => {});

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
  } catch {
    return [];
  }
}

export async function scheduleLeadCallback(params: {
  consultationId: string;
  callbackAt: Date;
  note?: string;
  actorId: string;
  actorName?: string | null;
}): Promise<void> {
  const now = new Date();
  await firestore
    .collection("consultationRequests")
    .doc(params.consultationId)
    .set(
      {
        callbackAt: Timestamp.fromDate(params.callbackAt),
        callbackNote: params.note || null,
        updatedAt: Timestamp.fromDate(now),
        leadStage: "consulting",
      },
      { merge: true }
    );

  await addTimelineActivity({
    consultationId: params.consultationId,
    type: "reminder",
    note: `[재통화 예약] ${params.callbackAt.toLocaleString("ko-KR")} / 메모: ${params.note || "없음"}`,
    actorId: params.actorId,
    actorName: params.actorName,
    metadata: { callbackAt: params.callbackAt.toISOString(), note: params.note },
  });

  await createAuditLog({
    actorId: params.actorId,
    action: "timeline.callback_scheduled",
    entityType: "consultation",
    entityId: params.consultationId,
    afterJson: {
      callbackAt: params.callbackAt.toISOString(),
      note: params.note,
    },
  }).catch(() => {});
}
