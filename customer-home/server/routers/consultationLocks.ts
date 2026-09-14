import { z } from "zod";
import { Timestamp, FieldValue } from "firebase-admin/firestore";
import { firebaseAdminProcedure, firebaseAgentProcedure, router } from "../_core/trpc.js";
import { consultationDoc } from "../db/collections.js";
import { createAuditLog } from "../db.js";
import { assertLeadAccessById } from "../leadAccessHelpers.js";

export const consultationLocksRouter = router({
  lockConsultation: firebaseAgentProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const docRef = consultationDoc(input.consultationId);
      const lead = await assertLeadAccessById(input.consultationId, ctx.user);
      const data = lead as any;
      const now = Date.now();
      const actorId = ctx.user?.openId ?? "agent";
      const actorName = ctx.user?.name ?? ctx.user?.email ?? "상담원";

      const existingLock = data?.lockedBy;
      if (existingLock && existingLock.openId !== actorId) {
        const lockedTime = existingLock.lockedAt?.toMillis ? existingLock.lockedAt.toMillis() : new Date(existingLock.lockedAt).getTime();
        const diffMinutes = (now - lockedTime) / (1000 * 60);
        if (diffMinutes < 15) {
          return { isLocked: true, lockedBy: { openId: existingLock.openId, name: existingLock.name, lockedAt: existingLock.lockedAt } };
        }
      }

      const lockPayload = { openId: actorId, name: actorName, lockedAt: Timestamp.fromMillis(now) };
      await docRef.update({ lockedBy: lockPayload });
      return { isLocked: false, lockedBy: lockPayload };
    }),

  heartbeatLock: firebaseAgentProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const lead = await assertLeadAccessById(input.consultationId, ctx.user);
      const data = lead as any;
      const actorId = ctx.user?.openId ?? "agent";
      const actorName = ctx.user?.name ?? ctx.user?.email ?? "상담원";
      const existingLock = data?.lockedBy;

      if (!existingLock || existingLock.openId !== actorId) {
        throw new Error("락 소유자만 하트비트를 갱신할 수 있습니다.");
      }

      const now = Date.now();
      const lockPayload = { openId: actorId, name: actorName, lockedAt: Timestamp.fromMillis(now) };
      await consultationDoc(input.consultationId).update({ lockedBy: lockPayload });
      return { success: true, lockedBy: lockPayload };
    }),

  unlockConsultation: firebaseAgentProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const lead = await assertLeadAccessById(input.consultationId, ctx.user);
      const data = lead as any;
      const actorId = ctx.user?.openId ?? "agent";
      if (data?.lockedBy?.openId === actorId) {
        await consultationDoc(input.consultationId).update({ lockedBy: FieldValue.delete() });
      }
      return { success: true };
    }),

  forceUnlockConsultation: firebaseAdminProcedure
    .input(z.object({ consultationId: z.string().min(1), reason: z.string().default("관리자 강제 잠금 해제") }))
    .mutation(async ({ input, ctx }) => {
      await assertLeadAccessById(input.consultationId, ctx.user);
      const docRef = consultationDoc(input.consultationId);
      await docRef.update({ lockedBy: FieldValue.delete() });

      const actorId = ctx.user?.openId ?? "manager";
      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: "consultation.force_unlock",
        entityType: "consultation",
        entityId: input.consultationId,
        afterJson: { reason: input.reason, unlockedAt: new Date().toISOString() },
      });
      return { success: true };
    }),
});
