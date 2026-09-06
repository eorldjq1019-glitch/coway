import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { Timestamp } from "firebase-admin/firestore";
import { firebaseAgentProcedure, router } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS, consultationDoc } from "../db/collections.js";
import { createAuditLog } from "../db.js";
import { assertTransition } from "../../shared/leadStage.js";
import { listNotificationsForOperator, markNotificationRead, markAllNotificationsRead } from "../db/notifications.js";

const formatDoc = (doc: FirebaseFirestore.DocumentSnapshot) => {
  const data = doc.data() ?? {};
  return {
    id: doc.id,
    ...data,
    createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : data.createdAt,
    updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate().toISOString() : data.updatedAt,
  };
};

export const leadInboxRouter = router({
  list: firebaseAgentProcedure
    .input(
      z.object({
        updatedAfter: z.string().optional(),
        source: z.string().optional(),
        scope: z.enum(["my", "branch", "all"]).optional(),
        status: z.string().optional(),
        marketingConsent: z.boolean().optional(),
      }).optional()
    )
    .query(async ({ input, ctx }) => {
      let query: FirebaseFirestore.Query = firestore.collection(CONSULTATIONS);
      const isSuper = ["president", "super_admin"].includes(ctx.user?.role ?? "agent");
      if (!isSuper && ctx.user?.branchId) {
        query = query.where("branchId", "==", ctx.user.branchId);
      }
      if (input?.source) {
        query = query.where("source", "==", input.source);
      }
      if (input?.status === "unassigned") {
        query = query.where("assignedToUserId", "==", null);
      } else if (input?.status === "in_progress") {
        query = query.where("leadStage", "in", [
          "qualified", "consulting", "quote_sent", "installation_review",
          "submitted-to-hq", "hq-review", "contract-sent", "install-scheduled"
        ]);
      } else if (input?.status === "agent_pending_confirmation") {
        query = query.where("status", "==", "agent_pending_confirmation");
      }
      if (input?.updatedAfter) {
        const threshold = new Date(input.updatedAfter);
        if (!isNaN(threshold.getTime())) query = query.where("updatedAt", ">", Timestamp.fromDate(threshold));
      }
      const snap = await query.orderBy("updatedAt", "desc").limit(300).get();
      let items = snap.docs.map(formatDoc);
      if (input?.scope === "my" && ctx.user?.openId) {
        items = items.filter((item) => (item as any).assigneeId === ctx.user?.openId || (item as any).assignedToUserId === ctx.user?.openId);
      }
      if (input?.status) {
        if (input.status === "agent_pending_confirmation") {
          items = items.filter((item: any) => item.status === "agent_pending_confirmation");
        } else if (input.status === "unassigned") {
          items = items.filter((item: any) => !item.assigneeId && !item.assignedToUserId && item.status !== "agent_pending_confirmation");
        } else if (input.status === "in_progress") {
          items = items.filter((item: any) => (item.assigneeId || item.assignedToUserId) && item.status !== "agent_pending_confirmation" && item.status !== "completed" && item.status !== "cancelled");
        } else {
          items = items.filter((item: any) => item.status === input.status || item.leadStage === input.status);
        }
      }
      if (input?.source) {
        items = items.filter((item: any) => item.source === input.source);
      }
      if (input?.marketingConsent) {
        items = items.filter((item: any) => item.marketingConsentAt != null);
      }

      let agentPendingCount = 0;
      try {
        let countQ: FirebaseFirestore.Query = firestore.collection(CONSULTATIONS).where("status", "==", "agent_pending_confirmation");
        if (!isSuper && ctx.user?.branchId) countQ = countQ.where("branchId", "==", ctx.user.branchId);
        const countSnap = typeof (countQ as any).count === "function" ? await (countQ as any).count().get() : await countQ.get();
        agentPendingCount = typeof countSnap.data === "function" ? countSnap.data().count : countSnap.size;
      } catch {
        agentPendingCount = items.filter((i: any) => i.status === "agent_pending_confirmation").length;
      }

      return { items, timestamp: new Date().toISOString(), agentPendingCount };
    }),

  agentPendingCount: firebaseAgentProcedure.query(async ({ ctx }) => {
    let countQ: FirebaseFirestore.Query = firestore.collection(CONSULTATIONS).where("status", "==", "agent_pending_confirmation");
    const isSuper = ["president", "super_admin"].includes(ctx.user?.role ?? "agent");
    if (!isSuper && ctx.user?.branchId) countQ = countQ.where("branchId", "==", ctx.user.branchId);
    const countSnap = typeof (countQ as any).count === "function" ? await (countQ as any).count().get() : await countQ.get();
    const count = typeof countSnap.data === "function" ? countSnap.data().count : countSnap.size;
    return { count };
  }),

  updateStage: firebaseAgentProcedure
    .input(z.object({ id: z.string().min(1), stage: z.string().min(1), note: z.string().optional() }))
    .mutation(async ({ input }) => {
      const docRef = consultationDoc(input.id);
      const snap = await docRef.get();
      if (!snap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "상담 내역을 찾을 수 없습니다." });
      const fromStage = snap.data()?.leadStage || "new";
      assertTransition(fromStage, input.stage);
      const now = new Date();
      await docRef.update({ leadStage: input.stage, updatedAt: Timestamp.fromDate(now), lastActivityAt: Timestamp.fromDate(now) });
      return { success: true };
    }),

  consultationRequestsSince: firebaseAgentProcedure
    .input(z.object({ updatedAfter: z.string().optional() }))
    .query(async ({ input, ctx }) => {
      let query: FirebaseFirestore.Query = firestore.collection(CONSULTATIONS);
      const isSuper = ["president", "super_admin"].includes(ctx.user?.role ?? "agent");
      if (!isSuper && ctx.user?.branchId) query = query.where("branchId", "==", ctx.user.branchId);
      if (input.updatedAfter) {
        const threshold = new Date(input.updatedAfter);
        if (!isNaN(threshold.getTime())) query = query.where("updatedAt", ">", Timestamp.fromDate(threshold));
      }
      const snap = await query.orderBy("updatedAt", "desc").limit(100).get();
      return { items: snap.docs.map(formatDoc), timestamp: new Date().toISOString() };
    }),

  notifications: firebaseAgentProcedure.query(async ({ ctx }) => {
    const actor = { openId: ctx.user?.openId ?? "anonymous", role: ctx.user?.role ?? "agent", branchId: ctx.user?.branchId ?? null };
    const list = await listNotificationsForOperator(actor);
    return list.map((item) => ({ ...item, isRead: item.readBy.includes(actor.openId) }));
  }),

  readNotification: firebaseAgentProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      await markNotificationRead(input.id, ctx.user?.openId ?? "anonymous");
      return { success: true };
    }),

  readAllNotifications: firebaseAgentProcedure.mutation(async ({ ctx }) => {
    const actor = { openId: ctx.user?.openId ?? "anonymous", role: ctx.user?.role ?? "agent", branchId: ctx.user?.branchId ?? null };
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
        if (!snap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "상담 내역을 찾을 수 없습니다." });
        const data = snap.data();
        const existingLock = data?.lockedBy;
        if (existingLock && existingLock.openId !== actorId) {
          const lockedTime = existingLock.lockedAt?.toMillis ? existingLock.lockedAt.toMillis() : new Date(existingLock.lockedAt).getTime();
          if ((now - lockedTime) / (1000 * 60) < 15) {
            throw new TRPCError({ code: "CONFLICT", message: `이미 다른 상담원(${existingLock.name || "담당자"})이 선점 중입니다.` });
          }
        }
        const lockPayload = { openId: actorId, name: actorName, lockedAt: Timestamp.fromMillis(now) };
        tx.update(docRef, { assigneeId: actorId, assignedAt: Timestamp.fromMillis(now), lockedBy: lockPayload, updatedAt: Timestamp.fromMillis(now) });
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

  processCancel: firebaseAgentProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const { processConsultationCancel } = await import("../db/consultations.js");
      return await processConsultationCancel(input.id, ctx.user?.openId ?? "agent", ctx.user?.email);
    }),

  processDeletion: firebaseAgentProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const { processConsultationDeletion } = await import("../db/consultations.js");
      return await processConsultationDeletion(input.id, ctx.user?.openId ?? "agent", ctx.user?.email);
    }),
});
