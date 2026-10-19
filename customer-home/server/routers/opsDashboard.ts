import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { managerProcedure, router } from "../_core/trpc.js";
import { resolveBranchScope } from "../leadAccessHelpers.js";
import { loadOpsDashboardData } from "../db/opsDashboardLoad.js";
import { computeOpsDashboard } from "../db/opsDashboard.js";
import { ymdKst } from "../../shared/kst.js";

const ymdRegex = /^\d{4}-\d{2}-\d{2}$/;

function isValidYmd(str: string): boolean {
  if (!ymdRegex.test(str)) return false;
  const [y, m, d] = str.split("-").map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export const opsDashboardRouter = router({
  summary: managerProcedure
    .input(
      z.object({
        from: z.string().regex(ymdRegex, "시작일 형식이 올바르지 않아요."),
        to: z.string().regex(ymdRegex, "종료일 형식이 올바르지 않아요."),
        branchId: z.string().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      if (!isValidYmd(input.from) || !isValidYmd(input.to)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "존재하지 않는 날짜예요." });
      }

      const todayKst = ymdKst(new Date());
      let toStr = input.to;
      if (toStr > todayKst) {
        toStr = todayKst;
      }

      if (input.from > toStr) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "시작일은 종료일보다 이전이어야 해요." });
      }

      const fromTime = Date.parse(`${input.from}T00:00:00Z`);
      const toTime = Date.parse(`${toStr}T00:00:00Z`);
      const days = Math.round((toTime - fromTime) / 86400000) + 1;
      if (days > 92) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "기간은 최대 92일까지 볼 수 있어요." });
      }

      const branchScope = resolveBranchScope(ctx.user);
      let enforcedBranchId: string | null = null;
      let loadAnalytics = false;

      if (branchScope.kind === "only") {
        enforcedBranchId = branchScope.branchId;
        loadAnalytics = false;
      } else {
        enforcedBranchId = input.branchId || null;
        loadAnalytics = !enforcedBranchId;
      }

      const data = await loadOpsDashboardData({
        branchId: enforcedBranchId,
        fromStr: input.from,
        toStr,
        loadAnalytics,
      });

      return computeOpsDashboard({
        leads: data.leads,
        users: data.users,
        products: data.products,
        analytics: data.analytics,
        range: { from: input.from, to: toStr },
        leadTruncated: data.leadTruncated,
        analyticsTruncated: data.analyticsTruncated,
      });
    }),
});
