import { firestore } from "../_core/firestore.js";
import { Timestamp } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { getConsultationRequestByPortalToken, createConsultationActivity } from "./crm.js";
import { createAuditLog } from "./admin.js";
import { decryptLeadContact } from "./leadCrypto.js";
import { hashLeadToken } from "../../shared/tokenHash.js";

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
  if (["installed", "completed"].includes(request.status)) {
    throw new TRPCError({ code: "CONFLICT", message: "이미 설치/완료된 상담은 취소할 수 없습니다." });
  }
  const now = new Date();
  await firestore.collection("consultationRequests").doc(request.id).update({
    status: "cancel_requested",
    cancelRequestedAt: Timestamp.fromDate(now),
    cancelReason: reason,
    cancelReasonDetail: reasonDetail || null,
    updatedAt: Timestamp.fromDate(now),
  });
  await createAuditLog({
    actorId: "customer",
    actorEmail: null,
    action: "consultation_cancel_requested",
    entityType: "consultation",
    entityId: request.id,
    afterJson: { status: "cancel_requested", reason, reasonDetail: reasonDetail || null, ip },
  });
  await createConsultationActivity({
    consultationId: request.id,
    type: "stage_changed",
    channel: "internal",
    actorId: "customer",
    body: `고객 포털에서 상담 취소를 요청했습니다: ${reason}`,
    metadataJson: { reason, reasonDetail },
  });
  return { success: true, status: "cancel_requested" };
}

export async function requestConsultationDeletion(token: string, reason?: string, ip?: string) {
  const request = await getConsultationRequestByPortalToken(token);
  if (!request) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
  const now = new Date();
  const dueAt = new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000);
  await firestore.collection("consultationRequests").doc(request.id).update({
    deletionRequestedAt: Timestamp.fromDate(now),
    deletionDueAt: Timestamp.fromDate(dueAt),
    deletionReason: reason || "고객 포털 삭제 요청",
    updatedAt: Timestamp.fromDate(now),
  });
  await createAuditLog({
    actorId: "customer",
    actorEmail: null,
    action: "consultation_deletion_requested",
    entityType: "consultation",
    entityId: request.id,
    afterJson: { deletionRequestedAt: now, deletionDueAt: dueAt, reason: reason || null, ip },
  });
  await createConsultationActivity({
    consultationId: request.id,
    type: "stage_changed",
    channel: "internal",
    actorId: "customer",
    body: "고객 포털에서 개인정보 삭제를 요청했습니다. (처리기한 10일)",
    metadataJson: { deletionRequestedAt: now, dueAt },
  });
  return { success: true, deletionRequestedAt: now, deletionDueAt: dueAt };
}

export async function processConsultationCancel(id: string, actorId: string, actorEmail?: string | null) {
  const docRef = firestore.collection("consultationRequests").doc(id);
  const snap = await docRef.get();
  if (!snap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
  const data = snap.data() as any;
  if (["installed", "completed"].includes(data.status)) {
    throw new TRPCError({ code: "CONFLICT", message: "이미 설치/완료된 상담은 취소할 수 없습니다." });
  }
  const now = new Date();
  await docRef.update({
    status: "cancelled",
    leadStage: "lost",
    cancelledAt: Timestamp.fromDate(now),
    updatedAt: Timestamp.fromDate(now),
  });
  await createAuditLog({
    actorId,
    actorEmail: actorEmail ?? null,
    action: "consultation.cancel_confirmed",
    entityType: "consultation",
    entityId: id,
    afterJson: { status: "cancelled", cancelledAt: now },
  });
  return { success: true };
}

export async function processConsultationDeletion(id: string, actorId: string, actorEmail?: string | null) {
  const docRef = firestore.collection("consultationRequests").doc(id);
  const snap = await docRef.get();
  if (!snap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
  const data = snap.data() as any;
  if (["installed", "completed"].includes(data.status) || data.contractNumber) {
    return { success: false, preserved: true, reason: "전자상거래법 제6조에 따른 계약 관련 5년 법정 보존 대상" };
  }
  const { purgeLeadImmediately } = await import("./retention.js");
  await purgeLeadImmediately(id, { reason: "customer_deletion_request" });
  const now = new Date();
  await createAuditLog({
    actorId,
    actorEmail: actorEmail ?? null,
    action: "consultation.deletion_completed",
    entityType: "consultation",
    entityId: id,
    afterJson: { deletedAt: now, masked: true },
  });
  return { success: true, preserved: false };
}
