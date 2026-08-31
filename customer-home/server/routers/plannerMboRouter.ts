import { z } from "zod";
import { router, firebaseAgentProcedure, managerProcedure } from "../_core/trpc.js";
import { listPlannerMboRecords, computeMboTier, computeMboEstimatedPayout } from "../db/plannerMbo.js";

export const plannerMboRouter = router({
  list: firebaseAgentProcedure
    .input(z.object({ branchId: z.string().optional() }).optional())
    .query(async ({ input, ctx }) => {
      const branchId = input?.branchId || ctx.user?.branchId || "gangnam";
      return listPlannerMboRecords(branchId);
    }),

  calculateSimulatedPayout: firebaseAgentProcedure
    .input(
      z.object({
        targetCount: z.number().int().min(1),
        currentCount: z.number().int().min(0),
        revenue: z.number().int().min(0),
      })
    )
    .query(({ input }) => {
      const achievementRate = Math.round((input.currentCount / input.targetCount) * 100);
      const { tier, bonusRate } = computeMboTier(achievementRate);
      const payout = computeMboEstimatedPayout(input.revenue, bonusRate);
      return {
        achievementRate,
        tier,
        bonusRate,
        estimatedPayout: payout,
      };
    }),
});
