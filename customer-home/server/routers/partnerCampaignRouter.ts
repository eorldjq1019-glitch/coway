import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, managerProcedure } from "../_core/trpc.js";
import { listPartnerCampaigns, createPartnerCampaign } from "../db/partnerCampaigns.js";
import { getInactivePartners } from "../db/partnerAnalytics.js";
import { listPartnerSettlementsForMonth } from "../db/partnerSettlements.js";
import { listReferralUsages } from "../db/partnerReferrals.js";
import { resolveBranchScope } from "../leadAccessHelpers.js";
import { firestore } from "../_core/firestore.js";
import { monthKeyKst } from "../../shared/kst.js";

export const partnerCampaignRouter = router({
  list: managerProcedure.query(async ({ ctx }) => {
    const scope = resolveBranchScope(ctx.user);
    const campaigns = await listPartnerCampaigns();
    return scope.kind === "only"
      ? campaigns.filter((c: any) => c.branchId === scope.branchId)
      : campaigns;
  }),

  conversions: managerProcedure
    .input(z.object({ slug: z.string() }))
    .query(async ({ ctx, input }) => {
      const scope = resolveBranchScope(ctx.user);
      const campSnap = await firestore.collection("partnerCampaigns").where("slug", "==", input.slug).limit(1).get();
      if (!campSnap || campSnap.empty || !campSnap.docs[0]) {
        throw new TRPCError({ code: "NOT_FOUND", message: "존재하지 않는 캠페인입니다." });
      }
      const camp = campSnap.docs[0].data();
      if (ctx.user?.role !== "president" && ctx.user?.role !== "super_admin") {
        if (!camp.branchId || (scope.kind === "only" && camp.branchId !== scope.branchId)) {
          throw new TRPCError({ code: "FORBIDDEN", message: "해당 지점의 캠페인이 아닙니다." });
        }
      }
      let query: any = firestore.collection("trackingEvents").where("utmCampaign", "==", input.slug);
      if (scope.kind === "only") {
        query = query.where("branchId", "==", scope.branchId);
      }
      const eventsSnap = await query.get();
      let visits = 0;
      let formStarts = 0;
      let submissions = 0;
      eventsSnap.docs.forEach((doc: any) => {
        const type = doc.data().eventType;
        if (type === "page_view" || type === "campaign_visit") visits += 1;
        else if (type === "form_started") formStarts += 1;
        else if (type === "form_submitted" || type === "apply_complete") submissions += 1;
      });
      const rate = visits > 0 ? Math.round((submissions / visits) * 1000) / 10 : 0;
      return {
        slug: input.slug,
        visits,
        formStarts,
        submissions,
        conversionRate: rate,
      };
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
    .mutation(async ({ ctx, input }) => {
      const scope = resolveBranchScope(ctx.user);
      const campaignData = scope.kind === "only" ? { ...input, branchId: scope.branchId } : input;
      const id = await createPartnerCampaign(campaignData as any);
      return { id };
    }),

  leaderboard: managerProcedure.query(async ({ ctx }) => {
    const scope = resolveBranchScope(ctx.user);
    const currentYearMonth = monthKeyKst();
    const branchId = scope.kind === "only" ? scope.branchId : undefined;
    const monthlyList = await listPartnerSettlementsForMonth(currentYearMonth, branchId);
    const leadCount = new Map<string, number>();
    for (const u of await listReferralUsages()) {
      if (!u.createdAt || monthKeyKst(new Date(u.createdAt)) !== currentYearMonth) continue;
      leadCount.set(u.referralCode, (leadCount.get(u.referralCode) ?? 0) + 1);
    }

    const topPartners = monthlyList
      .filter((p) => Boolean(p.confirmedAt) || (p.estimated ?? p.hqAmount ?? 0) > 0 || (p.contracts ?? 0) > 0)
      .sort((a, b) => ((b.estimated ?? b.hqAmount) || 0) - ((a.estimated ?? a.hqAmount) || 0))
      .slice(0, 3)
      .map((p, idx) => ({
        rank: idx + 1,
        name: p.name,
        code: p.cowaySellerCode || p.partnerId,
        leads: leadCount.get(p.partnerId) ?? 0,
        closed: p.contracts ?? 0,
        amount: p.estimated ?? p.hqAmount ?? 0,
        confirmed: Boolean(p.confirmedAt),
      }));

    return {
      topPartners,
      inactivePartners: await getInactivePartners(30, branchId ? [branchId] : undefined),
    };
  }),
});
