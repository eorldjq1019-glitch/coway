import { z } from "zod";
import { presidentProcedure, router } from "../_core/trpc.js";
import { getOverviewSummary } from "../db/overviewSummary.js";

export const overviewRouter = router({
  summary: presidentProcedure
    .input(
      z
        .object({
          days: z.union([z.literal(7), z.literal(30), z.literal(90)]).default(30),
          forceRefresh: z.boolean().optional(),
        })
        .default({ days: 30 })
    )
    .query(async ({ input }) => {
      return getOverviewSummary({
        days: input.days,
        forceRefresh: input.forceRefresh,
      });
    }),
});
