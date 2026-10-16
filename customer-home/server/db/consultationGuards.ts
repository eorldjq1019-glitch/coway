import { TRPCError } from "@trpc/server";
import { Timestamp, FieldValue } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { txAuditLog } from "./txAudit.js";
import { toFirestoreDoc } from "./admin.shared.js";

export const PURGE_CLAIM_TIMEOUT_MS = 10 * 60 * 1000; // 10분

export function isPurgeCompleted(data: any): boolean {
  return data?.isPurged === true && Boolean(data?.relatedPurgedAt) && !data?.purgeIncomplete;
}

export function assertPurgeClaimable(data: any, now: Date): void {
  if (data?.purgeClaimedAt) {
    const claimedAt = data.purgeClaimedAt.toDate ? data.purgeClaimedAt.toDate() : new Date(data.purgeClaimedAt);
    if (now.getTime() - claimedAt.getTime() < PURGE_CLAIM_TIMEOUT_MS) {
      throw new TRPCError({ code: "CONFLICT", message: "삭제 처리 중입니다." });
    }
  }
}

export function toJsDate(val: any): Date {
  if (!val) return new Date();
  if (val.toDate && typeof val.toDate === "function") return val.toDate();
  if (val instanceof Date) return val;
  return new Date(val);
}

export async function processConsultationCancel(id: string, actorId: string, actorEmail?: string | null) {
  const docRef = firestore.collection("consultationRequests").doc(id);

  return await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    if (!snap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
    const data = snap.data() as any;

    if (data.status === "cancelled") {
      return { success: true, alreadyDone: true };
    }

    if (["installed", "completed"].includes(data.status)) {
      throw new TRPCError({ code: "CONFLICT", message: "이미 설치/완료된 상담은 취소할 수 없습니다." });
    }

    const now = new Date();
    tx.update(docRef, {
      status: "cancelled",
      leadStage: "lost",
      cancelledAt: Timestamp.fromDate(now),
      updatedAt: Timestamp.fromDate(now),
    });

    txAuditLog(tx, `${id}_cancel_confirmed`, {
      actorId,
      actorEmail: actorEmail ?? null,
      action: "consultation.cancel_confirmed",
      entityType: "consultation",
      entityId: id,
      afterJson: { status: "cancelled", cancelledAt: now },
      createdAt: now,
    });

    return { success: true };
  });
}

export async function ensureAuditOnce(id: string, input: Record<string, any>): Promise<void> {
  const auditDocRef = firestore.collection("auditLogs").doc(id);
  try {
    await auditDocRef.create(toFirestoreDoc(input));
  } catch (e: any) {
    const isAlreadyExists =
      e?.code === 6 ||
      e?.code === "ALREADY_EXISTS" ||
      (typeof e?.message === "string" && (
        e.message.includes("ALREADY_EXISTS") ||
        e.message.includes("already exists") ||
        e.message.includes("Document already exists")
      ));
    if (!isAlreadyExists) {
      throw e;
    }
  }
}

export async function processConsultationDeletion(id: string, actorId: string, actorEmail?: string | null) {
  const docRef = firestore.collection("consultationRequests").doc(id);

  const claimResult = await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    if (!snap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
    const data = snap.data() as any;

    if (["installed", "completed"].includes(data.status) || data.contractNumber) {
      return { type: "preserved" as const, reason: "전자상거래법 제6조에 따른 계약 관련 5년 법정 보존 대상" };
    }

    if (isPurgeCompleted(data)) {
      return { type: "alreadyDone" as const };
    }

    const now = new Date();
    assertPurgeClaimable(data, now);

    tx.update(docRef, {
      purgeClaimedAt: Timestamp.fromDate(now),
      updatedAt: Timestamp.fromDate(now),
    });

    return { type: "claimed" as const, now };
  });

  if (claimResult.type === "preserved") {
    return { success: false, preserved: true, reason: claimResult.reason };
  }

  if (claimResult.type === "alreadyDone") {
    const completedAt = new Date();
    await ensureAuditOnce(`${id}_deletion_completed`, {
      actorId,
      actorEmail: actorEmail ?? null,
      action: "consultation.deletion_completed",
      entityType: "consultation",
      entityId: id,
      afterJson: { deletedAt: completedAt, masked: true },
      createdAt: completedAt,
    });
    return { success: true, preserved: false, alreadyDone: true };
  }

  try {
    const { purgeLeadImmediately } = await import("./retention.js");
    await purgeLeadImmediately(id, { reason: "customer_deletion_request" });

    const reSnap = await docRef.get();
    const reData = reSnap.data() as any;

    if (isPurgeCompleted(reData)) {
      const completedAt = new Date();
      await ensureAuditOnce(`${id}_deletion_completed`, {
        actorId,
        actorEmail: actorEmail ?? null,
        action: "consultation.deletion_completed",
        entityType: "consultation",
        entityId: id,
        afterJson: { deletedAt: completedAt, masked: true },
        createdAt: completedAt,
      });

      await docRef.update({
        purgeClaimedAt: FieldValue.delete(),
      });

      return { success: true, preserved: false };
    } else {
      await docRef.update({
        purgeClaimedAt: FieldValue.delete(),
      });

      return { success: true, preserved: false, purgeIncomplete: true };
    }
  } catch (err) {
    try {
      await docRef.update({
        purgeClaimedAt: FieldValue.delete(),
      });
    } catch (releaseErr) {
      console.warn("[consultationGuards] Failed to release purge claim", releaseErr);
    }
    throw err;
  }
}

