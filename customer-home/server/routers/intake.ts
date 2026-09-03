import { z } from "zod";
import { TRPCError } from "@trpc/server";
import {
  publicProcedure,
  firebaseAgentProcedure,
  router,
} from "../_core/trpc.js";
import {
  getIntakePacket,
  buildOrUpdateIntakePacket,
  submitIntakeToHq,
  updateLeadHqStage,
} from "../db/intakePackets.js";
import {
  storeSensitiveEnvelope,
  revealSensitiveEnvelope,
} from "../db/sensitiveEnvelopes.js";

const contractorTypeSchema = z.enum([
  "individual",
  "soleProprietor",
  "corporate",
  "nonProfit",
]);

const hqStageSchema = z.enum([
  "submitted-to-hq",
  "hq-review",
  "contract-sent",
  "install-scheduled",
  "installed",
]);

export const intakeRouter = router({
  getPacket: publicProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .query(async ({ input }) => {
      const packet = await getIntakePacket(input.consultationId);
      if (!packet) {
        return buildOrUpdateIntakePacket(input.consultationId, {}, "individual");
      }
      return packet;
    }),

  updatePacket: publicProcedure
    .input(
      z.object({
        consultationId: z.string().min(1),
        values: z.record(z.string(), z.any()),
        contractorType: contractorTypeSchema.optional(),
      })
    )
    .mutation(async ({ input }) => {
      return buildOrUpdateIntakePacket(
        input.consultationId,
        input.values,
        input.contractorType || "individual"
      );
    }),

  storeSensitive: publicProcedure
    .input(
      z.object({
        consultationId: z.string().min(1),
        plainText: z.string().min(1).max(100),
      })
    )
    .mutation(async ({ input }) => {
      return storeSensitiveEnvelope(input.consultationId, input.plainText);
    }),

  revealSensitive: firebaseAgentProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? "agent";
      const actorRole = ctx.user?.role ?? "agent";
      const actorName = ctx.user?.name ?? "상담원";
      return revealSensitiveEnvelope(input.consultationId, {
        id: actorId,
        role: actorRole,
        name: actorName,
      });
    }),

  submitToHq: firebaseAgentProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? "agent";
      const actorRole = ctx.user?.role ?? "agent";
      const actorName = ctx.user?.name ?? "상담원";
      return submitIntakeToHq(input.consultationId, {
        id: actorId,
        role: actorRole,
        name: actorName,
      });
    }),

  updateHqStage: firebaseAgentProcedure
    .input(
      z.object({
        consultationId: z.string().min(1),
        stage: hqStageSchema,
      })
    )
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? "agent";
      const actorName = ctx.user?.name ?? "상담원";
      await updateLeadHqStage(input.consultationId, input.stage, {
        id: actorId,
        name: actorName,
      });
      return { success: true, stage: input.stage };
    }),
});
