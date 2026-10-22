import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { developerProcedure, router } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import { createAuditLog } from "../db/auditLogs.js";
import { getCapacityMetrics, DEFAULT_CAPACITY_LIMITS } from "../capacity/capacityMetrics.js";
import { getSavingModeState } from "../capacity/savingMode.js";
import { maskPhoneNumber } from "../../shared/pii.js";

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

function maskConfigPayload(data: Record<string, any> | null): Record<string, any> | null {
  if (!data) return null;
  const copy = { ...data };
  if (copy.capacityAlertPhone !== undefined) {
    copy.capacityAlertPhone = maskPhoneNumber(copy.capacityAlertPhone);
  }
  return copy;
}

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

      const docRef = firestore.doc("systemConfigs/capacityLimits");
      let beforeDocData: Record<string, any> | null = null;

      await firestore.runTransaction(async (tx) => {
        const snap = await tx.get(docRef);
        const currentData = snap.exists ? (snap.data() as Record<string, any>) : null;
        beforeDocData = currentData ? { ...currentData } : null;

        const effective = {
          ...DEFAULT_CAPACITY_LIMITS,
          ...(currentData ?? {}),
          ...input,
        };

        if (effective.warnPercent >= effective.criticalPercent) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "경고 기준은 위험 기준보다 낮아야 합니다.",
          });
        }

        tx.set(docRef, payload, { merge: true });
      });

      const actorId = ctx.user?.openId ?? ctx.user?.id ?? "developer";
      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: "capacity.save_limits",
        entityType: "systemConfig",
        entityId: "capacityLimits",
        beforeJson: maskConfigPayload(beforeDocData),
        afterJson: maskConfigPayload(payload),
      }).catch(() => {
        console.error("[capacity] audit failed");
        return null;
      });

      return { success: true };
    }),
});
