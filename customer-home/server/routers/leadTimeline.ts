import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { agentProcedure, router } from "../_core/trpc.js";
import { addTimelineActivity, getTimelineActivities, scheduleLeadCallback } from "../db/timeline.js";
import { firestore } from "../_core/firestore.js";
import { canAccessLead } from "../../shared/leadAccess.js";

async function assertLeadAccess(consultationId: string, user: { openId: string; role: string; branchId?: string | null }) {
  const doc = await firestore.collection("consultationRequests").doc(consultationId).get();
  if (!doc.exists) {
    throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
  }
  const lead = doc.data();
  const result = canAccessLead({
    actorRole: user.role,
    actorOpenId: user.openId,
    actorBranchId: user.branchId ?? null,
    leadBranchId: lead?.branchId ?? null,
    leadAssigneeId: lead?.assigneeId ?? null,
  });
  if (!result.allowed) {
    throw new TRPCError({ code: "FORBIDDEN", message: result.reason });
  }
  return { id: doc.id, ...lead };
}

export const leadTimelineRouter = router({
  getTimeline: agentProcedure
    .input(z.object({ consultationId: z.string() }))
    .query(async ({ input, ctx }) => {
      await assertLeadAccess(input.consultationId, ctx.user!);
      return getTimelineActivities(input.consultationId);
    }),

  addActivity: agentProcedure
    .input(
      z.object({
        consultationId: z.string(),
        type: z.enum(["call", "visit", "quote_sent", "status_change", "note", "stage_changed"]),
        note: z.string().min(1).max(2000),
        metadata: z.record(z.string(), z.unknown()).optional(),
        newStage: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await assertLeadAccess(input.consultationId, ctx.user!);
      const id = await addTimelineActivity({
        consultationId: input.consultationId,
        type: input.type,
        note: input.note,
        actorId: ctx.user!.openId,
        actorName: ctx.user!.name || "상담원",
        metadata: input.metadata,
        newStage: input.newStage,
      });
      return { success: true, activityId: id };
    }),

  scheduleCallback: agentProcedure
    .input(
      z.object({
        consultationId: z.string(),
        callbackAt: z.string().datetime(),
        note: z.string().max(500).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await assertLeadAccess(input.consultationId, ctx.user!);
      const callbackDate = new Date(input.callbackAt);
      if (callbackDate.getTime() <= Date.now()) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "재통화 희망 시간은 현재 이후여야 합니다." });
      }

      await scheduleLeadCallback({
        consultationId: input.consultationId,
        callbackAt: callbackDate,
        note: input.note,
        actorId: ctx.user!.openId,
        actorName: ctx.user!.name || "상담원",
      });

      return { success: true, callbackAt: input.callbackAt };
    }),

  inboxLeads: agentProcedure
    .input(
      z.object({
        scope: z.enum(["my", "branch"]).default("my"),
      })
    )
    .query(async ({ input, ctx }) => {
      const user = ctx.user!;
      const isManager = user.role === "manager" || user.role === "president" || user.role === "super_admin";

      let query = firestore.collection("consultationRequests") as FirebaseFirestore.Query;
      if (input.scope === "my" || !isManager) {
        query = query.where("assigneeId", "==", user.openId);
      } else if (user.branchId) {
        query = query.where("branchId", "==", user.branchId);
      }

      const snap = await query.limit(100).get();
      const items = snap.docs.map((d) => {
        const data = d.data();
        const preferredAt = data.preferredAt?.toDate ? data.preferredAt.toDate() : data.preferredAt ? new Date(data.preferredAt) : new Date();
        const slaDueAt = data.slaDueAt?.toDate ? data.slaDueAt.toDate() : data.slaDueAt ? new Date(data.slaDueAt) : new Date(Date.now() + 4 * 3600000);
        const callbackAt = data.callbackAt?.toDate ? data.callbackAt.toDate() : data.callbackAt ? new Date(data.callbackAt) : null;
        return {
          id: d.id,
          name: data.name || "익명",
          phone: data.phone || "",
          leadStage: data.leadStage || "new",
          assigneeId: data.assigneeId || null,
          assigneeName: data.assigneeName || null,
          preferredAt,
          slaDueAt,
          callbackAt,
          callbackNote: data.callbackNote || null,
          reapplyCount: data.reapplyCount || 1,
          planJson: data.planJson || null,
          source: data.source || null,
        };
      });

      // SLA 임박 순 (slaDueAt 오름차순) 정렬
      return items.sort((a, b) => a.slaDueAt.getTime() - b.slaDueAt.getTime());
    }),
});
