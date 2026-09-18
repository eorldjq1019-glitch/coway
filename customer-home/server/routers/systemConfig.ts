import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { managerProcedure, presidentProcedure, router } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import { createAuditLog } from "../db.js";
import { Timestamp } from "firebase-admin/firestore";
import { getScaleThresholds, type ScaleThresholds } from "../db/scaleThresholds.js";

export const scaleThresholdsInputSchema = z.object({
  errorsWarn: z.number().int().min(100).max(1_000_000),
  errorsSentry: z.number().int().min(100).max(1_000_000),
  visitorsWarn: z.number().int().min(100).max(1_000_000),
  errorsMax: z.number().int().min(100).max(1_000_000),
  visitorsMax: z.number().int().min(100).max(1_000_000),
});

export const systemConfigRouter = router({
  getScaleThresholds: managerProcedure.query(async (): Promise<ScaleThresholds> => {
    return getScaleThresholds();
  }),

  updateScaleThresholds: presidentProcedure
    .input(scaleThresholdsInputSchema)
    .mutation(async ({ input, ctx }) => {
      if (input.errorsWarn >= input.errorsSentry || input.errorsSentry >= input.errorsMax) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "오류 임계치는 주의 < Sentry 검토 < 상한 순서여야 합니다 (errorsWarn < errorsSentry < errorsMax).",
        });
      }
      if (input.visitorsWarn >= input.visitorsMax) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "방문자 임계치는 주의 < 상한 순서여야 합니다 (visitorsWarn < visitorsMax).",
        });
      }

      const actorId = ctx.user?.openId ?? "admin";
      await firestore.collection("systemConfigs").doc("scaleThresholds").set({
        ...input,
        updatedAt: Timestamp.now(),
        updatedBy: actorId,
      }, { merge: true });

      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: "scale.thresholds_update",
        entityType: "system_configuration",
        entityId: "scaleThresholds",
        afterJson: input,
      });

      return { success: true, thresholds: input };
    }),

  scaleThresholds: router({
    get: managerProcedure.query(async (): Promise<ScaleThresholds> => {
      return getScaleThresholds();
    }),
    update: presidentProcedure
      .input(scaleThresholdsInputSchema)
      .mutation(async ({ input, ctx }) => {
        if (input.errorsWarn >= input.errorsSentry || input.errorsSentry >= input.errorsMax) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "오류 임계치는 주의 < Sentry 검토 < 상한 순서여야 합니다 (errorsWarn < errorsSentry < errorsMax).",
          });
        }
        if (input.visitorsWarn >= input.visitorsMax) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "방문자 임계치는 주의 < 상한 순서여야 합니다 (visitorsWarn < visitorsMax).",
          });
        }

        const actorId = ctx.user?.openId ?? "admin";
        await firestore.collection("systemConfigs").doc("scaleThresholds").set({
          ...input,
          updatedAt: Timestamp.now(),
          updatedBy: actorId,
        }, { merge: true });

        await createAuditLog({
          actorId,
          actorEmail: ctx.user?.email ?? null,
          action: "scale.thresholds_update",
          entityType: "system_configuration",
          entityId: "scaleThresholds",
          afterJson: input,
        });

        return { success: true, thresholds: input };
      }),
  }),
});
