import { Timestamp } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { requestHash } from "./requestHash.js";
import { txAuditLog } from "./txAudit.js";
import { createAuditLog } from "../db.js";
import { captureServerError } from "../_core/monitoring.js";
import { addTimelineActivity } from "./timeline.js";

export async function scheduleLeadCallback(params: {
  consultationId: string;
  callbackAt: Date;
  note?: string;
  actorId: string;
  actorName?: string | null;
  requestId?: string;
}): Promise<void> {
  if (params.requestId) {
    const consultRef = firestore.collection("consultationRequests").doc(params.consultationId);
    const actRef = consultRef.collection("activities").doc(params.requestId);

    await firestore.runTransaction(async (tx) => {
      const existingAct = await tx.get(actRef);
      const currentHash = requestHash({
        consultationId: params.consultationId,
        callbackAt: params.callbackAt,
        note: params.note || null,
        actorId: params.actorId,
      });

      if (existingAct.exists) {
        const savedHash = existingAct.data()?.requestHash;
        if (savedHash === currentHash) {
          return;
        }
        throw new TRPCError({
          code: "CONFLICT",
          message: "동일한 요청 식별자로 다른 내용의 재통화 예약이 요청되었습니다.",
        });
      }

      const now = new Date();
      tx.set(
        consultRef,
        {
          callbackAt: Timestamp.fromDate(params.callbackAt),
          callbackNote: params.note || null,
          updatedAt: Timestamp.fromDate(now),
          leadStage: "consulting",
        },
        { merge: true }
      );

      tx.create(actRef, {
        consultationId: params.consultationId,
        type: "reminder",
        note: `[재통화 예약] ${params.callbackAt.toLocaleString("ko-KR")} / 메모: ${params.note || "없음"}`,
        actorId: params.actorId,
        actorName: params.actorName || "상담원",
        metadata: { callbackAt: params.callbackAt.toISOString(), note: params.note || null },
        requestHash: currentHash,
        createdAt: Timestamp.fromDate(now),
      });

      txAuditLog(tx, `cb_${params.requestId}_activity`, {
        actorId: params.actorId,
        action: "timeline.activity_added",
        entityType: "consultation",
        entityId: params.consultationId,
        afterJson: {
          type: "reminder",
          note: `[재통화 예약] ${params.callbackAt.toLocaleString("ko-KR")} / 메모: ${params.note || "없음"}`,
          timestamp: now.toISOString(),
        },
        createdAt: now,
      });

      txAuditLog(tx, `cb_${params.requestId}_scheduled`, {
        actorId: params.actorId,
        action: "timeline.callback_scheduled",
        entityType: "consultation",
        entityId: params.consultationId,
        afterJson: {
          callbackAt: params.callbackAt.toISOString(),
          note: params.note || null,
        },
        createdAt: now,
      });
    });
    return;
  }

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
  }).catch((e) => {
    captureServerError(e, { stage: "timeline.callbackAudit" });
  });
}
