import { z } from "zod";
import { agentProcedure, router } from "../_core/trpc.js";
import { getOpsLiveMetrics } from "../db/metrics.js";
import { resolveBranchScope } from "../../shared/branchScope.js";

export const adminOpsMetricsRouter = router({
  getLiveMetrics: agentProcedure
    .input(
      z
        .object({
          forceRefresh: z.boolean().optional(),
        })
        .optional()
    )
    .query(async ({ input, ctx }) => {
      const scope = resolveBranchScope(ctx.user);
      const metrics = await getOpsLiveMetrics(input?.forceRefresh, scope);
      return metrics;
    }),
});
