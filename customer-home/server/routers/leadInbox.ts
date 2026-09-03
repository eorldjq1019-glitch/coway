import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { Timestamp } from "firebase-admin/firestore";
import { firebaseAgentProcedure, router } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS, consultationDoc } from "../db/collections.js";
import { createAuditLog } from "../db.js";
import {
  listNotificationsForOperator,
  markNotificationRead,
  markAllNotificationsRead,
} from "../db/notifications.js";

export const leadInboxRouter = router({
  consultationRequestsSince: firebaseAgentProcedure
    .input(z.object({ updatedAfter: z.string().optional() }))
    .query(async ({ input, ctx }) => {
      let query: FirebaseFirestore.Query = firestore.collection(CONSULTATIONS);

      const callerRole = ctx.user?.role ?? "agent";
      const isSuper = ["president", "developer", "super_admin"].includes(callerRole);
      if (!isSuper && ctx.user?.branchId) {
        query = query.where("branchId", "==", ctx.user.branchId);
      }

      if (input.updatedAfter) {
        const threshold = new Date(input.updatedAfter);
        if (!isNaN(threshold.getTime())) {
          query = query.where("updatedAt", ">", Timestamp.fromDate(threshold));
        }
      }

      const snap = await query.orderBy("updatedAt", "desc").limit(100).get();
      const items = snap.docs.map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : data.createdAt,
          updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate().toISOString() : data.updatedAt,
        };
      });

      return {
        items,
        timestamp: new Date().toISOString(),
      };
    }),

  notifications: firebaseAgentProcedure.query(async ({ ctx }) => {
    const actor = {
      openId: ctx.user?.openId ?? "anonymous",
      role: ctx.user?.role ?? "agent",
      branchId: ctx.user?.branchId ?? null,
    };
    const list = await listNotificationsForOperator(actor);
    return list.map((item) => ({
      ...item,
      isRead: item.readBy.includes(actor.openId),
    }));
  }),

  readNotification: firebaseAgentProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const openId = ctx.user?.openId ?? "anonymous";
      await markNotificationRead(input.id, openId);
      return { success: true };
    }),

  readAllNotifications: firebaseAgentProcedure.mutation(async ({ ctx }) => {
    const actor = {
      openId: ctx.user?.openId ?? "anonymous",
      role: ctx.user?.role ?? "agent",
      branchId: ctx.user?.branchId ?? null,
    };
    const count = await markAllNotificationsRead(actor);
    return { success: true, markedCount: count };
  }),

  claimLead: firebaseAgentProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? "agent";
      const actorName = ctx.user?.name ?? ctx.user?.email ?? "상담원";
      const docRef = consultationDoc(input.id);
      const now = Date.now();

      const result = await firestore.runTransaction(async (tx) => {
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
              message: `이미 다른 상담원(${existingLock.name || "담당자"})이 선점 중입니다.`,
            });
          }
        }

        const lockPayload = {
          openId: actorId,
          name: actorName,
          lockedAt: Timestamp.fromMillis(now),
        };

        tx.update(docRef, {
          assigneeId: actorId,
          assignedAt: Timestamp.fromMillis(now),
          lockedBy: lockPayload,
          updatedAt: Timestamp.fromMillis(now),
        });

        return { id: input.id, assigneeId: actorId, lockedBy: lockPayload };
      });

      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: "lead.claim",
        entityType: "consultation",
        entityId: input.id,
        afterJson: { assigneeId: actorId },
      });

      return { success: true, ...result };
    }),
});
