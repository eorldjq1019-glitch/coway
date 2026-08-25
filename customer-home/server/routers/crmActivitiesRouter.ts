import { z } from "zod";
import { firebaseAuthedProcedure, router } from "../_core/trpc.js";
import { addCrmActivity, listCrmActivities } from "../db/crmActivities.js";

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
});
