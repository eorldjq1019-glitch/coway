import { Timestamp, FieldValue } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { consultationDoc } from "./collections.js";
import { createAuditLog } from "./admin.js";
import { isConsultationLockEnabled } from "./consultationLockFlag.js";

export interface ConsultationLockInfo {
  openId: string;
  name: string;
  lockedAt: Timestamp;
}

function parseLockedAtToMillis(lockedAt: unknown): number | null {
  if (!lockedAt) return null;
  if (typeof (lockedAt as { toMillis?: unknown }).toMillis === "function") {
    const ms = (lockedAt as { toMillis: () => number }).toMillis();
    return Number.isNaN(ms) ? null : ms;
  }
  if (lockedAt instanceof Date) {
    const ms = lockedAt.getTime();
    return Number.isNaN(ms) ? null : ms;
  }
  if (typeof lockedAt === "string" || typeof lockedAt === "number") {
    const ms = new Date(lockedAt).getTime();
    return Number.isNaN(ms) ? null : ms;
  }
  return null;
}

export async function acquireConsultationLock(
  consultationId: string,
  actorId: string,
  actorName: string,
  options?: { assignLead?: boolean }
): Promise<{ isLocked: boolean; lockedBy: ConsultationLockInfo }> {
  const docRef = consultationDoc(consultationId);
  const now = Date.now();
  const lockOn = await isConsultationLockEnabled();

  return await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    if (!snap.exists) {
      throw new Error("상담 내역을 찾을 수 없습니다.");
    }

    const data = snap.data();
    const existingLock = data?.lockedBy as ConsultationLockInfo | undefined;
    if (existingLock && existingLock.openId !== actorId && lockOn) {
      const lockedTime = parseLockedAtToMillis(existingLock.lockedAt);
      // lockedTime이 없거나 NaN(파싱 실패)인 경우 안전을 위해 락이 유효한 것으로 간주하여 CONFLICT 처리
      const isLockActive = lockedTime === null || (now - lockedTime) / (1000 * 60) < 15;
      if (isLockActive) {
        // 항목6: {isLocked:true} 반환 대신 CONFLICT throw
        throw new TRPCError({
          code: "CONFLICT",
          message: `이미 다른 상담원(${existingLock.name ?? existingLock.openId})이 선점 중입니다.`,
        });
      }
    }

    const lockPayload: ConsultationLockInfo = {
      openId: actorId,
      name: actorName,
      lockedAt: Timestamp.fromMillis(now),
    };

    const updatePayload: Record<string, unknown> = {
      lockedBy: lockPayload,
      updatedAt: Timestamp.fromMillis(now),
    };
    if (options?.assignLead) {
      updatePayload.assigneeId = actorId;
      updatePayload.assignedAt = Timestamp.fromMillis(now);
    }

    tx.update(docRef, updatePayload);
    return { isLocked: false, lockedBy: lockPayload };
  });
}


export async function heartbeatConsultationLock(
  consultationId: string,
  actorId: string,
  actorName: string
): Promise<{ success: boolean; lockedBy: ConsultationLockInfo }> {
  const docRef = consultationDoc(consultationId);
  const now = Date.now();

  return await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    if (!snap.exists) throw new Error("상담 내역을 찾을 수 없습니다.");

    const data = snap.data();
    const existingLock = data?.lockedBy as ConsultationLockInfo | undefined;
    if (!existingLock || existingLock.openId !== actorId) {
      throw new Error("락 소유자만 하트비트를 갱신할 수 있습니다.");
    }

    const lockedTime = parseLockedAtToMillis(existingLock.lockedAt);
    const isExpired = lockedTime !== null && (now - lockedTime) / (1000 * 60) >= 15;
    if (isExpired) {
      throw new Error("만료된 락은 하트비트로 갱신할 수 없습니다. 다시 잠금을 획득하세요.");
    }

    const lockPayload: ConsultationLockInfo = {
      openId: actorId,
      name: actorName,
      lockedAt: Timestamp.fromMillis(now),
    };
    tx.update(docRef, { lockedBy: lockPayload });
    return { success: true, lockedBy: lockPayload };
  });
}

export async function unlockConsultation(
  consultationId: string,
  actorId: string
): Promise<{ success: boolean }> {
  const docRef = consultationDoc(consultationId);

  return await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    if (!snap.exists) return { success: true };

    const data = snap.data();
    if (data?.lockedBy?.openId === actorId) {
      tx.update(docRef, { lockedBy: FieldValue.delete() });
    }
    return { success: true };
  });
}

export async function forceUnlockConsultation(
  consultationId: string,
  reason: string,
  actorId: string,
  actorEmail?: string | null
): Promise<{ success: boolean }> {
  const docRef = consultationDoc(consultationId);

  await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    if (snap.exists) {
      tx.update(docRef, { lockedBy: FieldValue.delete() });
    }
  });

  await createAuditLog({
    actorId,
    actorEmail: actorEmail ?? null,
    action: "consultation.force_unlock",
    entityType: "consultation",
    entityId: consultationId,
    afterJson: { reason, unlockedAt: new Date().toISOString() },
  });
  return { success: true };
}
