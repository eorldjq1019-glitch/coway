import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { activitiesOf, consultationDoc } from "./collections.js";
import { ymdKst } from "../../shared/kst.js";
import { requestHash } from "./requestHash.js";
import type { ActivityType } from "./crmActivities.js";

export interface AddCrmActivityOnceInput {
  consultationId: string;
  type: ActivityType;
  actorId: string;
  actorName?: string | null;
  note: string;
  metadata?: Record<string, unknown> | null;
  requestId: string;
  createdAt?: Date;
}

export interface AddCrmActivityOnceOptions {
  incrementCall?: boolean;
  lockUpdate?: {
    lockedBy: Record<string, unknown>;
  } | null;
}

export async function addCrmActivityOnce(
  input: AddCrmActivityOnceInput,
  options?: AddCrmActivityOnceOptions
): Promise<{ id: string; created: boolean }> {
  const currentHash = requestHash({
    type: input.type,
    note: input.note,
    metadata: input.metadata ?? null,
  });

  const actRef = activitiesOf(input.consultationId).doc(input.requestId);

  return await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(actRef);
    if (snap.exists) {
      const data = snap.data();
      if (data?.requestHash === currentHash) {
        return { id: input.requestId, created: false };
      }
      throw new TRPCError({
        code: "CONFLICT",
        message: "CONFLICT: requestId 재시도의 활동 내용이 기존 활동과 일치하지 않습니다.",
      });
    }

    const now = input.createdAt ?? new Date();
    tx.create(actRef, {
      consultationId: input.consultationId,
      type: input.type,
      actorId: input.actorId,
      actorName: input.actorName ?? "상담원",
      note: input.note,
      metadata: input.metadata ?? null,
      createdAt: Timestamp.fromDate(now),
      requestHash: currentHash,
    });

    if (options?.incrementCall) {
      const date = ymdKst();
      const attendRef = firestore
        .collection("agentAttendances")
        .doc(`${input.actorId}_${date}`);
      tx.set(
        attendRef,
        {
          openId: input.actorId,
          date,
          dailyCallsCompleted: FieldValue.increment(1),
          updatedAt: new Date(),
        },
        { merge: true }
      );
    }

    if (options?.lockUpdate) {
      tx.update(consultationDoc(input.consultationId), options.lockUpdate);
    }

    return { id: input.requestId, created: true };
  });
}
