import { z } from "zod";
import { developerProcedure, router } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import { createAuditLog } from "../db/auditLogs.js";
import { getCapacityMetrics } from "../capacity/capacityMetrics.js";
import { getSavingModeState } from "../capacity/savingMode.js";

const saveLimitsInputSchema = z.object({
  warnPercent: z.number().int().min(1).max(100).optional(),
  criticalPercent: z.number().int().min(1).max(100).optional(),
  monthlyVisitorsLimit: z.number().int().min(1).optional(),
  supabaseDbSizeBytes: z.number().int().min(1).optional(),
  firestoreDailyReadsLimit: z.number().int().min(10000).max(10000000).optional(),
  capacityAlertPhone: z
    .string()
    .regex(/^\d{10,11}$/, "전화번호는 숫자 10~11자리만 가능합니다.")
    .optional()
    .nullable(),
});

export const capacityRouter = router({
  status: developerProcedure.query(async () => {
    const [capacityData, savingMode] = await Promise.all([
      getCapacityMetrics(),
      getSavingModeState(),
    ]);
    return {
      ...capacityData,
      savingMode,
    };
  }),

  saveLimits: developerProcedure
    .input(saveLimitsInputSchema)
    .mutation(async ({ input, ctx }) => {
      const payload: Record<string, unknown> = {
        updatedAt: new Date().toISOString(),
      };
      if (input.warnPercent !== undefined) payload.warnPercent = input.warnPercent;
      if (input.criticalPercent !== undefined) payload.criticalPercent = input.criticalPercent;
      if (input.monthlyVisitorsLimit !== undefined) payload.monthlyVisitorsLimit = input.monthlyVisitorsLimit;
      if (input.supabaseDbSizeBytes !== undefined) payload.supabaseDbSizeBytes = input.supabaseDbSizeBytes;
      if (input.firestoreDailyReadsLimit !== undefined) {
        payload.firestoreDailyReadsLimit = input.firestoreDailyReadsLimit;
      }
      if (input.capacityAlertPhone !== undefined) {
        payload.capacityAlertPhone = input.capacityAlertPhone ?? "";
      }

      await firestore.collection("systemConfigs").doc("capacityLimits").set(payload, { merge: true });

      const actorId = ctx.user?.openId ?? ctx.user?.id ?? "developer";
      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: "capacity.save_limits",
        entityType: "systemConfig",
        entityId: "capacityLimits",
        afterJson: payload,
      }).catch(() => null);

      return { success: true };
    }),
});
