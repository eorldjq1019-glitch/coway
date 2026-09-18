import { z } from "zod";
import { managerProcedure, presidentProcedure, router } from "../_core/trpc.js";
import { getScaleThresholds, saveScaleThresholds } from "../db/scaleThresholds.js";
import { createAuditLog } from "../db/auditLogs.js";

export const scaleProcedures = {
  getScaleThresholds: managerProcedure.query(async () => {
    return getScaleThresholds();
  }),
  updateScaleThresholds: presidentProcedure
    .input(
      z.object({
        errorsWarn: z.number().int().min(0),
        errorsSentry: z.number().int().min(0),
        visitorsWarn: z.number().int().min(0),
        errorsMax: z.number().int().min(0),
        visitorsMax: z.number().int().min(0),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await saveScaleThresholds(input);
      const actorId = ctx.user?.openId ?? "admin";
      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: "systemConfig.updateScaleThresholds",
        entityType: "systemConfig",
        entityId: "scaleThresholds",
        afterJson: input,
      });
      return { success: true };
    }),
};

export const systemConfigsScaleRouter = router(scaleProcedures);
