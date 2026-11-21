import { branchScopedProcedure } from "../_core/trpc.js";
import { cachedRead } from "../db/readCache.js";
import { loadPartnerDashboard } from "../db/partnerDashboard.js";

export const partnerDashboardProcedures = {
  dashboardSummary: branchScopedProcedure.query(({ ctx }) => {
    const scope = ctx.branchScope;
    const key = scope.kind === "all" ? "partnerDashboard:all" : `partnerDashboard:only:${[...scope.ids].sort().join(",")}`;
    return cachedRead(key, 60_000, () => loadPartnerDashboard(scope));
  }),
};
