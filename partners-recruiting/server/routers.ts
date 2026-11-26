import { z } from "zod";
import {
  createConsultation, getCampaign, getConsultationCompletion, getCustomerPortal,
  getLeadSurvey, getSetting, listContent, queueLeadAutomations, recordTrackingEvent,
  submitLeadSurvey, toggleOnboardingTask,
} from "./db.js";
import { TRPCError } from "@trpc/server";
import { systemRouter } from "./_core/systemRouter.js";
import { publicProcedure, router } from "./_core/trpc.js";
import { consultationInputSchema, contentTypeSchema, trackingEventSchema } from "./partnersSchemas.js";
import { leadTokenSchema } from "./leadToken.js";
import { listPublicHeroSlides, listPublicCareerCards } from "./db/frontendContent.js";
import { assertRateLimit } from "./rateLimit.js";
import { getRecruitingClaims, getBusinessInfo, getCommissionConfig, getCommissionTable } from "./db/settingsConfig.js";
import { createLeadNewNotification } from "./db/leadNotification.js";
import { captureServerError } from "./_core/monitoring.js";
import { resolveReferralCode } from "./db/referralLookup.js";
import { toPublicSubmitResult, toPublicCampaign, clampPublicContent } from "./publicMappers.js";
import { assertContactMethodEnabled, readEnabledContactMethods } from "./applyContactMethods.js";
import { sanitizeLandingTexts } from "../shared/landingTexts.js";
import { readLegalDoc } from "./legalDocRead.js";

export const appRouter = router({
  system: systemRouter,
  public: router({
    config: publicProcedure.query(async () => {
      let cmsError = false;
      const readCmsOrNull = async <T>(fn: () => Promise<T>, stage: string): Promise<T | null> => {
        try { return await fn(); } catch (err) { cmsError = true; captureServerError(err, { stage }); return null; }
      };

      const [
        kakaoChannelUrl, heroTopEarning, heroAvgEarning, heroOfficeWorkerAvg,
        recruitingClaims, businessInfo, commission, commissionTable, slides, cards, faqList,
        heroEyebrowRaw, heroHeadlineRaw, heroStatLineRaw, applyLockedWeekdaysRaw,
        applyContactMethodsRaw, landingTextsRaw,
      ] = await Promise.all([
        getSetting("kakaoChannelUrl"), getSetting("heroTopEarning"), getSetting("heroAvgEarning"),
        getSetting("heroOfficeWorkerAvg"), getRecruitingClaims(), getBusinessInfo(),
        getCommissionConfig(), getCommissionTable(),
        readCmsOrNull(() => listPublicHeroSlides(), "cmsStatus.slides"),
        readCmsOrNull(() => listPublicCareerCards(), "cmsStatus.cards"),
        readCmsOrNull(() => listContent("faq", "ko"), "cmsStatus.faq"),
        getSetting("heroEyebrow"), getSetting("heroHeadline"), getSetting("heroStatLine"),
        getSetting("applyLockedWeekdays"), getSetting("applyContactMethods"),
        readCmsOrNull(() => getSetting("landingTexts"), "landingTexts"),
      ]);

      const cmsStatus = {
        hasSlides: slides !== null ? slides.length > 0 : null,
        hasCards: cards !== null ? cards.length > 0 : null,
        hasFaq: faqList !== null ? faqList.length > 0 : null,
        hasCommission: Boolean(commission && commission.perUnitKrw != null),
        hasCommissionTable: Boolean(commissionTable && commissionTable.length > 0),
        hasBusinessInfo: Boolean(businessInfo && Object.keys(businessInfo).length > 0),
        error: cmsError,
      };

      let applyLockedWeekdays: number[] = [];
      if (applyLockedWeekdaysRaw) {
        try {
          const parsed = JSON.parse(applyLockedWeekdaysRaw);
          if (Array.isArray(parsed) && parsed.every((n) => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 6)) {
            applyLockedWeekdays = parsed.filter((v: number, i: number, a: number[]) => a.indexOf(v) === i).sort((a: number, b: number) => a - b);
          }
        } catch (err) { captureServerError(err, { stage: "routers.public.config.applyLockedWeekdays" }); }
      }

      const applyContactMethods = await readEnabledContactMethods(async () => applyContactMethodsRaw);

      const heroCopy = {
        eyebrow: heroEyebrowRaw?.trim() ? heroEyebrowRaw.trim() : null,
        headline: heroHeadlineRaw?.trim() ? heroHeadlineRaw.trim() : null,
        statLine: heroStatLineRaw?.trim() ? heroStatLineRaw.trim() : null,
      };

      const landingTexts = sanitizeLandingTexts(landingTextsRaw);

      return {
        kakaoChannelUrl, heroTopEarning: heroTopEarning || null, heroAvgEarning: heroAvgEarning || null,
        heroOfficeWorkerAvg: heroOfficeWorkerAvg || null, recruitingClaims, businessInfo, commission,
        commissionTable, cmsStatus, heroCopy, applyLockedWeekdays, applyContactMethods, landingTexts,
      };
    }),
    submitConsultation: publicProcedure.input(consultationInputSchema).mutation(async ({ input, ctx }) => {
      const ip = (ctx.req?.ip || "unknown").split(",")[0].trim();
      await assertRateLimit(`consultation:${ip}`, { maxRequests: 5, windowMs: 15 * 60 * 1000 });
      await assertContactMethodEnabled(input.preferredContactMethod, getSetting);
      if (input.website && input.website.trim().length > 0) {
        return { id: input.idempotencyKey, createdAt: new Date(), completionToken: "ok", customerToken: "ok", assignedToUserId: null };
      }
      const { consent: _consent, interestCategories, note, ...consultation } = input;
      const rental = input.kind === "rental" ? { planJson: { productIds: [], monthlyTotal: 0, interestCategories: interestCategories ?? [] }, ...(note ? { contactPreference: { mode: "call", channels: ["phone"], note } } : {}) } : {};
      const ref = await resolveReferralCode(consultation.referralCode);
      const created = await createConsultation({
        ...consultation, ...rental,
        referralCode: ref.code,
        branchId: ref.branchId,
        referralCodeRaw: ref.raw,
        referralCodeInvalid: ref.invalid,
      });
      if (!(created as any).isExisting) {
        await queueLeadAutomations(created.id);
      }
      await createLeadNewNotification({
        consultationId: created.id,
        name: input.name, rental: input.kind === "rental",
        branchId: (created as any).reapplied ? (created as any).branchId : ((created as any).branchId ?? ref.branchId),
        ...((created as any).reapplied ? { reapplyKey: input.idempotencyKey } : {}),
      });
      if (!(created as any).isExisting) {
        await recordTrackingEvent({ eventType: "form_submitted", path: "/", visitorId: `lead-${created.id}`, referralCode: ref.code ?? undefined, utmSource: input.utmSource, utmMedium: input.utmMedium, utmCampaign: input.utmCampaign });
      }
      return toPublicSubmitResult(created);
    }),
    completion: publicProcedure.input(z.object({ token: leadTokenSchema })).query(async ({ input, ctx }) => {
      const ip = (ctx.req?.ip || "unknown").split(",")[0].trim();
      await assertRateLimit(`portal-read:completion:${ip}`, { maxRequests: 60, windowMs: 15 * 60 * 1000 });
      return getConsultationCompletion(input.token);
    }),
    customerPortal: publicProcedure.input(z.object({ token: leadTokenSchema })).query(async ({ input, ctx }) => {
      const ip = (ctx.req?.ip || "unknown").split(",")[0].trim();
      await assertRateLimit(`portal-read:customer:${ip}`, { maxRequests: 60, windowMs: 15 * 60 * 1000 });
      return getCustomerPortal(input.token);
    }),
    onboardingToggle: publicProcedure.input(z.object({ token: leadTokenSchema, taskKey: z.string().min(2).max(48), completed: z.boolean() })).mutation(async ({ input, ctx }) => {
      const ip = (ctx.req?.ip || "unknown").split(",")[0].trim();
      await assertRateLimit(`onboarding:${ip}`, { maxRequests: 30, windowMs: 15 * 60 * 1000 });
      const portal = await getCustomerPortal(input.token);
      if (!portal) throw new TRPCError({ code: "NOT_FOUND", message: "유효하지 않은 고객 확인 링크입니다." });
      await toggleOnboardingTask(portal.lead.id, input.taskKey, input.completed);
      return { success: true };
    }),
    content: publicProcedure
      .input(z.object({ type: contentTypeSchema.optional(), locale: z.string().min(2).max(8).default("ko") }))
      .query(async ({ input, ctx }) => {
        const ip = (ctx.req?.ip || "unknown").split(",")[0].trim();
        await assertRateLimit(`public-content:${ip}`, { maxRequests: 60, windowMs: 60 * 1000 });
        const items = await listContent(input.type, input.locale, true);
        return clampPublicContent(items, 100);
      }),
    campaign: publicProcedure.input(z.object({ slug: z.string().min(3).max(80) })).query(async ({ input }) => toPublicCampaign(await getCampaign(input.slug))),
    survey: publicProcedure.input(z.object({ token: leadTokenSchema })).query(async ({ input, ctx }) => {
      const ip = (ctx.req?.ip || "unknown").split(",")[0].trim();
      await assertRateLimit(`portal-read:survey:${ip}`, { maxRequests: 60, windowMs: 15 * 60 * 1000 });
      return getLeadSurvey(input.token);
    }),
    submitSurvey: publicProcedure.input(z.object({ token: leadTokenSchema, score: z.number().int().min(1).max(5), feedback: z.string().trim().max(1000).optional() })).mutation(async ({ input, ctx }) => {
      const ip = (ctx.req?.ip || "unknown").split(",")[0].trim();
      await assertRateLimit(`survey:${ip}`, { maxRequests: 5, windowMs: 15 * 60 * 1000 });
      return submitLeadSurvey(input.token, input.score, input.feedback);
    }),
    track: publicProcedure.input(trackingEventSchema).mutation(async ({ input, ctx }) => {
      const ip = (ctx.req?.ip || "unknown").split(",")[0].trim();
      await assertRateLimit(`track:${ip}`, { maxRequests: 60, windowMs: 60 * 1000 });
      await recordTrackingEvent(input);
      return { success: true };
    }),
    heroSlides: publicProcedure.query(async () => {
      try {
        return await listPublicHeroSlides();
      } catch (error) {
        console.error("[public.heroSlides error]", error);
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to load hero slides", cause: error });
      }
    }),
    careerCards: publicProcedure.query(async () => {
      try {
        return await listPublicCareerCards();
      } catch (error) {
        console.error("[public.careerCards error]", error);
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to load career cards", cause: error });
      }
    }),
    validateReferral: publicProcedure
      .input(z.object({ code: z.string().trim().min(1).max(32) }))
      .query(async ({ input, ctx }) => {
        const ip = (ctx.req?.ip || "unknown").split(",")[0].trim();
        await assertRateLimit(`refcheck:${ip}`, { maxRequests: 30, windowMs: 60 * 1000 });
        const r = await resolveReferralCode(input.code);
        return { status: r.code ? "valid" : r.invalid ? "invalid" : "unknown" } as const;
      }),
    legalDoc: publicProcedure
      .input(z.object({ docId: z.enum(["privacy_policy", "terms_of_service"]) }))
      .query(async ({ input }) => {
        return readLegalDoc(input.docId);
      }),
  }),
});

export type AppRouter = typeof appRouter;
export { leadTokenSchema };
