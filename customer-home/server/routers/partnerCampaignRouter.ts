import { z } from "zod";
import { router, agentProcedure, managerProcedure } from "../_core/trpc.js";
import {
  listPartnerCampaigns,
  getCampaignConversions,
  createPartnerCampaign,
} from "../db/partnerCampaigns.js";
import { getInactivePartners } from "../db/partnerAnalytics.js";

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
    // Return sample top performers + inactive partners
    return {
      topPartners: [
        { rank: 1, name: "김*호", code: "CW_KIM_01", leads: 42, closed: 18, amount: 2160000 },
        { rank: 2, name: "박*진", code: "CW_PARK_08", leads: 35, closed: 14, amount: 1680000 },
        { rank: 3, name: "이*수", code: "CW_LEE_03", leads: 28, closed: 11, amount: 1320000 },
      ],
      inactivePartners: await getInactivePartners(30),
    };
  }),
});
