import { z } from "zod";
import { presidentProcedure, router } from "../_core/trpc.js";
import { loadAnalyticsSummary } from "../db/analyticsSummary.js";

interface CacheEntry {
  data: any;
  cachedAt: number;
}

const summaryCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 60 * 1000; // 60초 메모리 캐시

export function clearAnalyticsSummaryCache(): void {
  summaryCache.clear();
}

export const analyticsRouter = router({
  summary: presidentProcedure
    .input(
      z.object({
        app: z.enum(["customer", "partners"]).default("customer"),
        from: z.number().optional(),
        to: z.number().optional(),
      })
    )
    .query(async ({ input }: { input: { app: "customer" | "partners"; from?: number; to?: number } }) => {
      const now = Date.now();
      const fromTs = input.from ?? now - 7 * 24 * 60 * 60 * 1000;
      const toTs = input.to ?? now;
      const cacheKey = `${input.app}_${fromTs}_${toTs}`;

      const cached = summaryCache.get(cacheKey);
      if (cached && now - cached.cachedAt < CACHE_TTL_MS) {
        return cached.data;
      }

      const summaryResult = await loadAnalyticsSummary({
        app: input.app,
        fromTs,
        toTs,
      });

      summaryCache.set(cacheKey, { data: summaryResult, cachedAt: now });
      return summaryResult;
    }),
});
