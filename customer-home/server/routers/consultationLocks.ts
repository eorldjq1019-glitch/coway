import { z } from "zod";
import { firebaseAdminProcedure, firebaseAgentProcedure, router } from "../_core/trpc.js";
import { createAuditLog } from "../db.js";

export const consultationLocksRouter = router({
  lockConsultation: firebaseAgentProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const { getFirestore } = await import("../_core/firebase.js");
      const { Timestamp } = await import("firebase-admin/firestore");
      const docRef = getFirestore().collection("consultations").doc(input.consultationId);
      const snap = await docRef.get();
      if (!snap.exists) throw new Error("상담 내역을 찾을 수 없습니다.");

      const data = snap.data();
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

  unlockConsultation: firebaseAgentProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const { getFirestore } = await import("../_core/firebase.js");
      const { FieldValue } = await import("firebase-admin/firestore");
      const docRef = getFirestore().collection("consultations").doc(input.consultationId);
      const snap = await docRef.get();
      if (!snap.exists) return { success: true };

      const data = snap.data();
      const actorId = ctx.user?.openId ?? "agent";
      if (data?.lockedBy?.openId === actorId) {
        await docRef.update({ lockedBy: FieldValue.delete() });
      }
      return { success: true };
    }),

  forceUnlockConsultation: firebaseAdminProcedure
    .input(z.object({ consultationId: z.string().min(1), reason: z.string().default("관리자 강제 잠금 해제") }))
    .mutation(async ({ input, ctx }) => {
      const { getFirestore } = await import("../_core/firebase.js");
      const { FieldValue } = await import("firebase-admin/firestore");
      const docRef = getFirestore().collection("consultations").doc(input.consultationId);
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
