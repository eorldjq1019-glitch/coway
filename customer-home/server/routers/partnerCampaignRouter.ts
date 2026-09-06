import { z } from "zod";
import { router, agentProcedure, managerProcedure } from "../_core/trpc.js";
import {
  listPartnerCampaigns,
  getCampaignConversions,
  createPartnerCampaign,
} from "../db/partnerCampaigns.js";
import { getInactivePartners } from "../db/partnerAnalytics.js";
import { listPartnerSettlementsForMonth } from "../db/partnerSettlements.js";

export const partnerCampaignRouter = router({
  list: agentProcedure.query(async () => {
    return listPartnerCampaigns();
  }),

  conversions: agentProcedure
    .input(z.object({ slug: z.string() }))
    .query(async ({ input }) => {
      return getCampaignConversions(input.slug);
    }),

  create: managerProcedure
    .input(
      z.object({
        name: z.string(),
        slug: z.string(),
        channel: z.string(),
        targetAudience: z.string().optional(),
        utmSource: z.string(),
        utmMedium: z.string(),
        utmCampaign: z.string(),
        isActive: z.boolean().default(true),
      })
    )
    .mutation(async ({ input }) => {
      const id = await createPartnerCampaign(input);
      return { id };
    }),

  leaderboard: agentProcedure.query(async () => {
    const now = new Date();
    const currentYearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const monthlyList = await listPartnerSettlementsForMonth(currentYearMonth).catch(() => []);

    const topPartners = monthlyList
      .filter((p) => Boolean(p.confirmedAt) || p.hqAmount > 0)
      .sort((a, b) => (b.hqAmount || 0) - (a.hqAmount || 0))
      .slice(0, 3)
      .map((p, idx) => ({
        rank: idx + 1,
        name: p.name,
        code: p.cowaySellerCode || p.partnerId,
        leads: 0,
        closed: p.contracts ?? 0,
        amount: p.hqAmount || 0,
      }));

    return {
      topPartners,
      inactivePartners: await getInactivePartners(30).catch(() => []),
    };
  }),
});
