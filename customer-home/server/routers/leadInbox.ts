import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { Timestamp } from "firebase-admin/firestore";
import { firebaseAgentProcedure, router } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS, consultationDoc } from "../db/collections.js";
import { createAuditLog } from "../db.js";
import { assertTransition } from "../../shared/leadStage.js";
import { listNotificationsForOperator, markNotificationRead, markAllNotificationsRead } from "../db/notifications.js";
import { assertLeadAccessById, resolveBranchScope, toLeadListItem } from "../leadAccessHelpers.js";

export const leadInboxRouter = router({
  list: firebaseAgentProcedure
    .input(z.object({
      updatedAfter: z.string().optional(), source: z.string().optional(),
      scope: z.enum(["my", "branch", "all"]).optional(), status: z.string().optional(),
      marketingConsent: z.boolean().optional(),
    }).optional())
    .query(async ({ input, ctx }) => {
      const scope = resolveBranchScope(ctx.user);
      let query: FirebaseFirestore.Query = firestore.collection(CONSULTATIONS);
      if (scope.kind === "only") query = query.where("branchId", "==", scope.branchId);
      if (input?.source) query = query.where("source", "==", input.source);
      if (input?.status === "unassigned") {
        query = query.where("assignedToUserId", "==", null);
      } else if (input?.status === "in_progress") {
        query = query.where("leadStage", "in", [
          "qualified", "consulting", "quote_sent", "installation_review",
          "submitted-to-hq", "hq-review", "contract-sent", "install-scheduled",
        ]);
      } else if (input?.status === "agent_pending_confirmation") {
        query = query.where("status", "==", "agent_pending_confirmation");
      }
      if (input?.updatedAfter) {
        const threshold = new Date(input.updatedAfter);
        if (!isNaN(threshold.getTime())) query = query.where("updatedAt", ">", Timestamp.fromDate(threshold));
      }
      const snap = await query.orderBy("updatedAt", "desc").limit(300).get();
      let rawDocs = snap.docs;
      if (input?.scope === "my" && ctx.user?.openId) {
        rawDocs = rawDocs.filter((d: any) => {
          const data = d.data();
          return data?.assigneeId === ctx.user?.openId || data?.assignedToUserId === ctx.user?.openId;
        });
      }
      if (input?.status) {
        rawDocs = rawDocs.filter((d: any) => {
          const data = d.data();
          if (input.status === "agent_pending_confirmation") return data?.status === "agent_pending_confirmation";
          if (input.status === "unassigned") return !data?.assigneeId && !data?.assignedToUserId && data?.status !== "agent_pending_confirmation";
          if (input.status === "in_progress") return (data?.assigneeId || data?.assignedToUserId) && data?.status !== "agent_pending_confirmation" && data?.status !== "completed" && data?.status !== "cancelled";
          return data?.status === input.status || data?.leadStage === input.status;
        });
      }
      if (input?.source) {
        rawDocs = rawDocs.filter((d: any) => d.data()?.source === input.source);
      }
      if (input?.marketingConsent) {
        rawDocs = rawDocs.filter((d: any) => d.data()?.marketingConsentAt != null);
      }

      let agentPendingCount = 0;
      try {
        let countQ: FirebaseFirestore.Query = firestore.collection(CONSULTATIONS).where("status", "==", "agent_pending_confirmation");
        if (scope.kind === "only") countQ = countQ.where("branchId", "==", scope.branchId);
        const countSnap = await (countQ as any).count().get();
        agentPendingCount = countSnap.data().count;
      } catch {
        agentPendingCount = rawDocs.filter((d: any) => d.data()?.status === "agent_pending_confirmation").length;
      }

      return { items: rawDocs.map(toLeadListItem), timestamp: new Date().toISOString(), agentPendingCount };
    }),

  agentPendingCount: firebaseAgentProcedure.query(async ({ ctx }) => {
    const scope = resolveBranchScope(ctx.user);
    let countQ: FirebaseFirestore.Query = firestore.collection(CONSULTATIONS).where("status", "==", "agent_pending_confirmation");
    if (scope.kind === "only") countQ = countQ.where("branchId", "==", scope.branchId);
    try {
      const countSnap = await (countQ as any).count().get();
      return { count: countSnap.data().count };
    } catch {
      const snap = await countQ.get();
      return { count: snap.size };
    }
  }),

  updateStage: firebaseAgentProcedure
    .input(z.object({ id: z.string().min(1), stage: z.string().min(1), note: z.string().optional() }))
    .mutation(async ({ input, ctx }) => {
      const lead = await assertLeadAccessById(input.id, ctx.user);
      assertTransition(lead.leadStage || "new", input.stage);
      const now = new Date();
      await consultationDoc(input.id).update({ leadStage: input.stage, updatedAt: Timestamp.fromDate(now), lastActivityAt: Timestamp.fromDate(now) });
      return { success: true };
    }),

  consultationRequestsSince: firebaseAgentProcedure
    .input(z.object({ updatedAfter: z.string().optional() }))
    .query(async ({ input, ctx }) => {
      const scope = resolveBranchScope(ctx.user);
      let query: FirebaseFirestore.Query = firestore.collection(CONSULTATIONS);
      if (scope.kind === "only") query = query.where("branchId", "==", scope.branchId);
      if (input.updatedAfter) {
        const threshold = new Date(input.updatedAfter);
        if (!isNaN(threshold.getTime())) query = query.where("updatedAt", ">", Timestamp.fromDate(threshold));
      }
      const snap = await query.orderBy("updatedAt", "desc").limit(100).get();
      return { items: snap.docs.map(toLeadListItem), timestamp: new Date().toISOString() };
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
      const lead = await assertLeadAccessById(input.id, ctx.user);
      if (lead.status === "cancelled" || lead.status === "completed") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "이미 취소되거나 완료된 상담은 선점할 수 없습니다." });
      }
      const docRef = consultationDoc(input.id);
      const now = Date.now();

      const result = await firestore.runTransaction(async (tx) => {
        const snap = await tx.get(docRef);
        if (!snap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "상담 내역을 찾을 수 없습니다." });
        const data = snap.data();
        if (data?.status === "cancelled" || data?.status === "completed") {
          throw new TRPCError({ code: "BAD_REQUEST", message: "이미 취소되거나 완료된 상담은 선점할 수 없습니다." });
        }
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
        actorId, actorEmail: ctx.user?.email ?? null, action: "lead.claim", entityType: "consultation", entityId: input.id, afterJson: { assigneeId: actorId },
      });
      return { success: true, ...result };
    }),

  processCancel: firebaseAgentProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      await assertLeadAccessById(input.id, ctx.user);
      const { processConsultationCancel } = await import("../db/consultations.js");
      return await processConsultationCancel(input.id, ctx.user?.openId ?? "agent", ctx.user?.email);
    }),

  processDeletion: firebaseAgentProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      await assertLeadAccessById(input.id, ctx.user);
      const { processConsultationDeletion } = await import("../db/consultations.js");
      return await processConsultationDeletion(input.id, ctx.user?.openId ?? "agent", ctx.user?.email);
    }),
});
