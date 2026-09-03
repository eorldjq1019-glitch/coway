import { z } from "zod";
import { managerProcedure, router } from "../_core/trpc.js";
import { getReportsAnalytics } from "../db/analyticsLeads.js";
import { firestore } from "../_core/firestore.js";

export const leadReportsRouter = router({
  getReports: managerProcedure
    .input(
      z
        .object({
          from: z.string().datetime().optional(),
          to: z.string().datetime().optional(),
        })
        .optional()
    )
    .query(async ({ input, ctx }) => {
      const user = ctx.user!;
      const isSuper = user.role === "president" || user.role === "developer" || user.role === "super_admin";
      const branchId = isSuper ? undefined : user.branchId || undefined;

      const from = input?.from ? new Date(input.from) : undefined;
      const to = input?.to ? new Date(input.to) : undefined;

      const data = await getReportsAnalytics({
        branchId,
        from,
        to,
      });

      return data;
    }),

  getWeeklyTrend: managerProcedure.query(async ({ ctx }) => {
    const user = ctx.user!;
    const isSuper = user.role === "president" || user.role === "developer" || user.role === "super_admin";
    let query = firestore.collection("consultationRequests") as FirebaseFirestore.Query;
    if (!isSuper && user.branchId) {
      query = query.where("branchId", "==", user.branchId);
    }

    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const snap = await query.limit(300).get();
    let weeklyNew = 0;
    let weeklyWon = 0;
    let slaViolations = 0;

    for (const d of snap.docs) {
      const data = d.data();
      const rawCreated = data.createdAt;
      const createdAt = rawCreated?.toDate ? rawCreated.toDate() : rawCreated ? new Date(rawCreated) : null;
      if (createdAt && createdAt >= sevenDaysAgo) {
        weeklyNew++;
        if (data.leadStage === "won" || data.leadStage === "contract_ready") {
          weeklyWon++;
        }
        if (data.firstContactAt) {
          const firstContact = data.firstContactAt?.toDate ? data.firstContactAt.toDate() : new Date(data.firstContactAt);
          if (firstContact.getTime() - createdAt.getTime() > 30 * 60 * 1000) {
            slaViolations++;
          }
        }
      }
    }

    const weeklyConversionRate = weeklyNew > 0 ? Math.round((weeklyWon / weeklyNew) * 100) : 0;
    const weeklySlaRate = weeklyNew > 0 ? Math.max(0, Math.round(((weeklyNew - slaViolations) / weeklyNew) * 100)) : 100;

    return {
      weeklyNew,
      weeklyWon,
      weeklyConversionRate,
      weeklySlaRate,
    };
  }),
});
