import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { branchScopedProcedure } from "../_core/trpc.js";
import { cachedRead } from "../db/readCache.js";
import { loadPartnerDashboard } from "../db/partnerDashboard.js";
import { dashboardScopeKey } from "../db/partnerApplicants.js";
import { loadPartnerDashboardSeries, parseSeriesRange } from "../db/partnerDashboardSeries.js";

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const partnerDashboardProcedures = {
  dashboardSummary: branchScopedProcedure.query(({ ctx }) => {
    const scope = ctx.branchScope;
    return cachedRead(`partnerDashboard:${dashboardScopeKey(scope)}`, 60_000, () => loadPartnerDashboard(scope));
  }),
  dashboardSeries: branchScopedProcedure.input(z.object({ from: ymd, to: ymd })).query(({ ctx, input }) => {
    const range = parseSeriesRange(input.from, input.to);
    if (!range) throw new TRPCError({ code: "BAD_REQUEST", message: "SERIES_RANGE_INVALID" });
    const scope = ctx.branchScope;
    const key = `partnerDashboard:series:${dashboardScopeKey(scope)}:${input.from}:${input.to}`;
    return cachedRead(key, 60_000, () => loadPartnerDashboardSeries(scope, range));
  }),
};
