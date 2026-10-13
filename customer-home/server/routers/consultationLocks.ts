import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { Timestamp, FieldValue } from "firebase-admin/firestore";
import { firebaseAdminProcedure, firebaseAgentProcedure, router } from "../_core/trpc.js";
import { consultationDoc } from "../db/collections.js";
import { createAuditLog } from "../db.js";
import { firestore } from "../_core/firestore.js";
import { assertLeadAccessById } from "../leadAccessHelpers.js";
import { decryptLeadField, maskDisplayName } from "../db/leadCrypto.js";
import { isConsultationLockEnabled } from "../db/consultationLockFlag.js";

export const consultationLocksRouter = router({
  lockConsultation: firebaseAgentProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      await assertLeadAccessById(input.consultationId, ctx.user);
      const docRef = consultationDoc(input.consultationId);
      const now = Date.now();
      const actorId = ctx.user?.openId ?? "agent";
      const actorName = ctx.user?.name ?? ctx.user?.email ?? "상담원";
      if (!(await isConsultationLockEnabled())) return { isLocked: false, lockedBy: undefined };

      return await firestore.runTransaction(async (tx) => {
        const snap = await tx.get(docRef);
        if (!snap.exists) {
          throw new TRPCError({ code: "NOT_FOUND", message: "상담 내역을 찾을 수 없습니다." });
        }
        const data = snap.data();
        const existingLock = data?.lockedBy;
        if (existingLock && existingLock.openId !== actorId) {
          const lockedTime = existingLock.lockedAt?.toMillis
            ? existingLock.lockedAt.toMillis()
            : new Date(existingLock.lockedAt).getTime();
          const diffMinutes = (now - lockedTime) / (1000 * 60);
          if (diffMinutes < 15) {
            throw new TRPCError({
              code: "CONFLICT",
              message: `이미 다른 상담원(${existingLock.name || existingLock.openId})이 선점 중입니다.`,
            });
          }
        }
        const lockPayload = { openId: actorId, name: actorName, lockedAt: Timestamp.fromMillis(now) };
        tx.update(docRef, { lockedBy: lockPayload, updatedAt: Timestamp.fromMillis(now) });
        return { isLocked: false, lockedBy: lockPayload };
      });
    }),

  heartbeatLock: firebaseAgentProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      await assertLeadAccessById(input.consultationId, ctx.user);
      const docRef = consultationDoc(input.consultationId);
      const actorId = ctx.user?.openId ?? "agent";
      const actorName = ctx.user?.name ?? ctx.user?.email ?? "상담원";
      const now = Date.now();
      if (!(await isConsultationLockEnabled())) return { success: true };

      return await firestore.runTransaction(async (tx) => {
        const snap = await tx.get(docRef);
        if (!snap.exists) {
          throw new TRPCError({ code: "NOT_FOUND", message: "상담 내역을 찾을 수 없습니다." });
        }
        const data = snap.data();
        const existingLock = data?.lockedBy;
        if (!existingLock || existingLock.openId !== actorId) {
          throw new TRPCError({ code: "CONFLICT", message: "락 소유자만 하트비트를 갱신할 수 있습니다." });
        }
        const lockedTime = existingLock.lockedAt?.toMillis
          ? existingLock.lockedAt.toMillis()
          : new Date(existingLock.lockedAt).getTime();
        const diffMinutes = (now - lockedTime) / (1000 * 60);
        if (diffMinutes >= 15) {
          throw new TRPCError({ code: "CONFLICT", message: "만료된 락은 하트비트로 갱신할 수 없습니다. 다시 잠금을 획득하세요." });
        }
        const lockPayload = { openId: actorId, name: actorName, lockedAt: Timestamp.fromMillis(now) };
        tx.update(docRef, { lockedBy: lockPayload });
        return { success: true, lockedBy: lockPayload };
      });
    }),

  unlockConsultation: firebaseAgentProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      await assertLeadAccessById(input.consultationId, ctx.user);
      const docRef = consultationDoc(input.consultationId);
      const actorId = ctx.user?.openId ?? "agent";

      const result = await firestore.runTransaction(async (tx) => {
        const snap = await tx.get(docRef);
        if (!snap.exists) return { success: true, name: undefined };
        const data = snap.data();
        if (data?.lockedBy?.openId === actorId) {
          tx.update(docRef, { lockedBy: FieldValue.delete() });
        }
        return { success: true, name: data?.name };
      });

      const maskedLabel = result.name ? maskDisplayName(decryptLeadField(result.name, false)) : undefined;

      try {
        await createAuditLog({
          actorId, actorEmail: ctx.user?.email ?? null,
          action: "consultation.force_unlock", entityType: "consultation", entityId: input.consultationId,
          entityLabel: maskedLabel,
          afterJson: { unlockedAt: new Date().toISOString() },
        });
      } catch { /* 감사 실패가 본 작업을 막지 않는다 */ }

      return result;
    }),

  forceUnlockConsultation: firebaseAdminProcedure
    .input(z.object({ consultationId: z.string().min(1), reason: z.string().default("관리자 강제 잠금 해제") }))
    .mutation(async ({ input, ctx }) => {
      const lead = await assertLeadAccessById(input.consultationId, ctx.user);
      const docRef = consultationDoc(input.consultationId);

      await firestore.runTransaction(async (tx) => {
        const snap = await tx.get(docRef);
        if (snap.exists) {
          tx.update(docRef, { lockedBy: FieldValue.delete() });
        }
      });

      const actorId = ctx.user?.openId ?? "manager";
      const maskedLabel = lead.name ? maskDisplayName(decryptLeadField(lead.name, false)) : undefined;
      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: "consultation.force_unlock",
        entityType: "consultation",
        entityId: input.consultationId,
        entityLabel: maskedLabel,
        afterJson: { reason: input.reason, unlockedAt: new Date().toISOString() },
      });
      return { success: true };
    }),
});
