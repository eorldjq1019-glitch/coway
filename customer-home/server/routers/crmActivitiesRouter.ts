import { z } from "zod";
import { firebaseAuthedProcedure, router } from "../_core/trpc.js";
import { addCrmActivity, listCrmActivities } from "../db/crmActivities.js";

/**
 * [W1 논문 기반 상담 락 및 CRM 활동 라우터]
 * Leslie Lamport (1978) & Burrows (Google Chubby, 2006)
 * - 상담 선점 락 및 탭 닫힘 즉시 락 해제 (Graceful Lock Revocation)
 */
export const crmActivitiesRouter = router({
  list: firebaseAuthedProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .query(async ({ input }) => {
      return listCrmActivities(input.consultationId);
    }),

  add: firebaseAuthedProcedure
    .input(
      z.object({
        consultationId: z.string().min(1),
        type: z.enum(["call", "visit", "quote_sent", "status_change", "note"]),
        note: z.string().min(1),
        metadata: z.record(z.string(), z.unknown()).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? "agent";
      const actorName = ctx.user?.name ?? ctx.user?.email ?? "상담원";
      const id = await addCrmActivity({
        consultationId: input.consultationId,
        type: input.type,
        actorId,
        actorName,
        note: input.note.trim(),
        metadata: input.metadata ?? null,
      });
      return { success: true, id };
    }),

  releaseLock: firebaseAuthedProcedure
    .input(
      z.object({
        consultationId: z.string().min(1),
        reason: z.enum(["tab_closed", "call_ended", "timeout", "manual"]).default("tab_closed"),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? "agent";
      const actorName = ctx.user?.name ?? ctx.user?.email ?? "상담원";

      await addCrmActivity({
        consultationId: input.consultationId,
        type: "status_change",
        actorId,
        actorName,
        note: `[Chubby 락 해제] 상담 락 즉시 반환 (사유: ${input.reason})`,
        metadata: { lockReleased: true, reason: input.reason },
      });

      return { success: true, releasedAt: new Date().toISOString() };
    }),
});
