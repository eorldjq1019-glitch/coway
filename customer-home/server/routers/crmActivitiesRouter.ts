import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { Timestamp } from "firebase-admin/firestore";
import { firebaseAgentProcedure, router } from "../_core/trpc.js";
import { addCrmActivity, listCrmActivities } from "../db/crmActivities.js";
import { addCrmActivityOnce } from "../db/crmActivityOnce.js";
import { consultationDoc } from "../db/collections.js";
import { assertLeadAccessById } from "../leadAccessHelpers.js";
import { captureServerError } from "../_core/monitoring.js";
import { markFirstContact } from "../db/firstContact.js";
import { incrementTodayCalls } from "../db/agentDailyStats.js";

/**
 * [W1 논문 기반 상담 락 및 CRM 활동 라우터]
 * Leslie Lamport (1978) & Burrows (Google Chubby, 2006)
 * - 상담 선점 락 및 탭 닫힘 즉시 락 해제 (Graceful Lock Revocation)
 */
export const crmActivitiesRouter = router({
  list: firebaseAgentProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .query(async ({ input, ctx }) => {
      await assertLeadAccessById(input.consultationId, ctx.user);
      return listCrmActivities(input.consultationId);
    }),

  add: firebaseAgentProcedure
    .input(
      z.object({
        consultationId: z.string().min(1),
        type: z.enum(["call", "visit", "quote_sent", "status_change", "note"]),
        note: z.string().min(1),
        metadata: z.record(z.string(), z.unknown()).optional(),
        requestId: z.string().uuid().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const lead = await assertLeadAccessById(input.consultationId, ctx.user);
      const actorId = ctx.user?.openId ?? "agent";
      const actorName = ctx.user?.name ?? ctx.user?.email ?? "상담원";

      let id: string;
      if (input.requestId) {
        const isOwner = (lead as any)?.lockedBy?.openId === actorId;
        const lockUpdate = isOwner
          ? { lockedBy: { ...(lead as any).lockedBy, lockedAt: Timestamp.fromMillis(Date.now()) } }
          : null;

        const res = await addCrmActivityOnce(
          {
            consultationId: input.consultationId,
            type: input.type,
            actorId,
            actorName,
            note: input.note.trim(),
            metadata: input.metadata ?? null,
            requestId: input.requestId,
          },
          {
            incrementCall: input.type === "call",
            lockUpdate,
          }
        );
        id = res.id;
      } else {
        id = await addCrmActivity({
          consultationId: input.consultationId,
          type: input.type,
          actorId,
          actorName,
          note: input.note.trim(),
          metadata: input.metadata ?? null,
        });

        if (input.type === "call") {
          try { await incrementTodayCalls(actorId); } catch (e) { captureServerError(e, { stage: "crmActivities.incrementTodayCalls" }); }
        }

        if ((lead as any)?.lockedBy?.openId === actorId) {
          await consultationDoc(input.consultationId).update({
            lockedBy: { ...(lead as any).lockedBy, lockedAt: Timestamp.fromMillis(Date.now()) },
          });
        }
      }

      if (input.type === "call" || input.type === "visit" || input.type === "quote_sent" || input.type === "note") {
        try {
          await markFirstContact(input.consultationId);
        } catch (e) {
          captureServerError(e, { stage: "crmActivities.markFirstContact" });
        }
      }

      return { success: true, id };
    }),

  releaseLock: firebaseAgentProcedure
    .input(
      z.object({
        consultationId: z.string().min(1),
        reason: z.enum(["tab_closed", "call_ended", "timeout", "manual"]).default("tab_closed"),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await assertLeadAccessById(input.consultationId, ctx.user);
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
