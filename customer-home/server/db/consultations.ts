import { firestore } from "../_core/firestore.js";
import { Timestamp } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { getConsultationRequestByPortalToken } from "./crm.js";
import { decryptLeadContact } from "./leadCrypto.js";
import { hashLeadToken } from "../../shared/tokenHash.js";
import { txAuditLog } from "./txAudit.js";
import { toFirestoreDoc } from "./admin.shared.js";
import { toJsDate } from "./consultationGuards.js";

export { processConsultationCancel, processConsultationDeletion } from "./consultationGuards.js";

export async function getConsultationByConfirmationToken(token: string) {
  if (!token) return null;
  const hash = hashLeadToken(token);
  const snap = await firestore
    .collection("consultationRequests")
    .where("confirmationTokenHash", "==", hash)
    .limit(1)
    .get();
  if (!snap.empty) {
    const doc = snap.docs[0];
    return decryptLeadContact({ id: doc.id, ...doc.data() });
  }
  return null;
}

export async function setConsultationConfirmed(id: string, confirmedAt: Date = new Date()) {
  await firestore.collection("consultationRequests").doc(id).update({
    status: "confirmed",
    leadStage: "confirmed",
    consentConfirmedAt: Timestamp.fromDate(confirmedAt),
    updatedAt: Timestamp.fromDate(confirmedAt),
  });
}

export async function requestConsultationCancel(token: string, reason: string, reasonDetail?: string, ip?: string) {
  const request = await getConsultationRequestByPortalToken(token);
  if (!request) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });

  const docRef = firestore.collection("consultationRequests").doc(request.id);
  const actRef = firestore.collection("consultationActivities").doc(`${request.id}_cancel_requested`);

  return await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    if (!snap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
    const current = snap.data() as any;

    if (["installed", "completed"].includes(current.status)) {
      throw new TRPCError({ code: "CONFLICT", message: "이미 설치/완료된 상담은 취소할 수 없습니다." });
    }

    if (["cancel_requested", "cancelled"].includes(current.status)) {
      return { success: true, status: current.status, alreadyDone: true };
    }

    const now = new Date();
    tx.update(docRef, {
      status: "cancel_requested",
      cancelRequestedAt: Timestamp.fromDate(now),
      cancelReason: reason,
      cancelReasonDetail: reasonDetail || null,
      updatedAt: Timestamp.fromDate(now),
    });

    txAuditLog(tx, `${request.id}_cancel_requested`, {
      actorId: "customer",
      actorEmail: null,
      action: "consultation_cancel_requested",
      entityType: "consultation",
      entityId: request.id,
      afterJson: { status: "cancel_requested", reason, reasonDetail: reasonDetail || null, ip },
      createdAt: now,
    });

    tx.set(
      actRef,
      toFirestoreDoc({
        consultationId: request.id,
        type: "stage_changed",
        channel: "internal",
        actorId: "customer",
        body: `고객 포털에서 상담 취소를 요청했습니다: ${reason}`,
        metadataJson: { reason, reasonDetail },
        createdAt: now,
      })
    );

    return { success: true, status: "cancel_requested" };
  });
}

export async function requestConsultationDeletion(token: string, reason?: string, ip?: string) {
  const request = await getConsultationRequestByPortalToken(token);
  if (!request) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });

  const docRef = firestore.collection("consultationRequests").doc(request.id);
  const actRef = firestore.collection("consultationActivities").doc(`${request.id}_deletion_requested`);

  return await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    if (!snap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
    const current = snap.data() as any;

    if (current.deletionRequestedAt) {
      const deletionRequestedAt = toJsDate(current.deletionRequestedAt);
      const deletionDueAt = current.deletionDueAt
        ? toJsDate(current.deletionDueAt)
        : new Date(deletionRequestedAt.getTime() + 10 * 24 * 60 * 60 * 1000);
      return { success: true, deletionRequestedAt, deletionDueAt, alreadyDone: true };
    }

    const now = new Date();
    const dueAt = new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000);

    tx.update(docRef, {
      deletionRequestedAt: Timestamp.fromDate(now),
      deletionDueAt: Timestamp.fromDate(dueAt),
      deletionReason: reason || "고객 포털 삭제 요청",
      updatedAt: Timestamp.fromDate(now),
    });

    txAuditLog(tx, `${request.id}_deletion_requested`, {
      actorId: "customer",
      actorEmail: null,
      action: "consultation_deletion_requested",
      entityType: "consultation",
      entityId: request.id,
      afterJson: { deletionRequestedAt: now, deletionDueAt: dueAt, reason: reason || null, ip },
      createdAt: now,
    });

    tx.set(
      actRef,
      toFirestoreDoc({
        consultationId: request.id,
        type: "stage_changed",
        channel: "internal",
        actorId: "customer",
        body: "고객 포털에서 개인정보 삭제를 요청했습니다. (처리기한 10일)",
        metadataJson: { deletionRequestedAt: now, dueAt },
        createdAt: now,
      })
    );

    return { success: true, deletionRequestedAt: now, deletionDueAt: dueAt };
  });
}
