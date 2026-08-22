import { COOKIE_NAME } from "../shared/const.js";
import { z } from "zod";
import { createConsultation, createReferralCode, getAnalytics, getConsultationCompletion, getSetting, listReferralCodes, recordTrackingEvent, setReferralCodeEnabled, upsertSetting } from "./db.js";
import {
  addOperationsNote,
  createAppNotification,
  createLeadSurvey,
  ensureMessageTemplates,
  getAdvancedAnalytics,
  getCampaign,
  getCustomerPortal,
  getLeadSurvey,
  getOperationsLead,
  leadPriorities,
  leadStatuses,
  listAppNotifications,
  listAllUsersForAdmin,
  listCampaigns,
  listContent,
  listMessageQueue,
  listMessageTemplates,
  listOperationsLeads,
  listStaffUsers,
  markAppNotificationRead,
  queueLeadAutomations,
  setUserRole,
  submitLeadSurvey,
  toggleOnboardingTask,
  upsertCampaign,
  upsertContent,
  upsertMessageTemplate,
  updateMessageJobStatus,
  updateOperationsLead,
} from "./operations.js";
import { getSessionCookieOptions } from "./_core/cookies.js";
import { systemRouter } from "./_core/systemRouter.js";
import { adminProcedure, publicProcedure, router, staffProcedure } from "./_core/trpc.js";
import {
  campaignInputSchema,
  consultationInputSchema,
  consultationStatusSchema,
  contentInputSchema,
  contentTypeSchema,
  leadUpdateSchema,
  messageTemplateInputSchema,
  referralCodeInputSchema,
  trackingEventSchema,
} from "./partnersSchemas.js";

const messageJobStatusSchema = z.enum(["draft", "scheduled", "ready", "sent", "failed", "cancelled"]);

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  public: router({
    config: publicProcedure.query(async () => {
      const [kakaoChannelUrl, heroTopEarning, heroAvgEarning, heroOfficeWorkerAvg] = await Promise.all([
        getSetting("kakaoChannelUrl"),
        getSetting("heroTopEarning"),
        getSetting("heroAvgEarning"),
        getSetting("heroOfficeWorkerAvg"),
      ]);
      return {
        kakaoChannelUrl,
        heroTopEarning: heroTopEarning || "000,000",
        heroAvgEarning: heroAvgEarning || "00,000",
        heroOfficeWorkerAvg: heroOfficeWorkerAvg || "00만원",
      };
    }),
    submitConsultation: publicProcedure.input(consultationInputSchema).mutation(async ({ input }) => {
      const { consent: _consent, ...consultation } = input;
      const created = await createConsultation(consultation);
      await queueLeadAutomations(created.id);
      await Promise.all([
        createAppNotification({ targetRole: "manager", type: "new_lead", title: "새 상담 신청", body: `${input.name}님이 상담을 신청했습니다.`, actionUrl: "/admin/leads" }),
        createAppNotification({ targetRole: "admin", type: "new_lead", title: "새 상담 신청", body: `${input.name}님이 상담을 신청했습니다.`, actionUrl: "/admin/leads" }),
      ]);
      await recordTrackingEvent({ eventType: "form_submitted", path: "/", visitorId: `lead-${created.id}`, referralCode: input.referralCode, utmSource: input.utmSource, utmMedium: input.utmMedium, utmCampaign: input.utmCampaign });
      return created;
    }),
    completion: publicProcedure.input(z.object({ token: z.string().uuid() })).query(async ({ input }) => getConsultationCompletion(input.token)),
    customerPortal: publicProcedure.input(z.object({ token: z.string().uuid() })).query(async ({ input }) => getCustomerPortal(input.token)),
    onboardingToggle: publicProcedure.input(z.object({ token: z.string().uuid(), taskKey: z.string().min(2).max(48), completed: z.boolean() })).mutation(async ({ input }) => {
      const portal = await getCustomerPortal(input.token);
      if (!portal) throw new Error("유효하지 않은 고객 확인 링크입니다.");
      await toggleOnboardingTask(portal.lead.id, input.taskKey, input.completed);
      return { success: true };
    }),
    content: publicProcedure.input(z.object({ type: contentTypeSchema.optional(), locale: z.string().min(2).max(8).default("ko") })).query(({ input }) => listContent(input.type, input.locale, true)),
    campaign: publicProcedure.input(z.object({ slug: z.string().min(3).max(80) })).query(({ input }) => getCampaign(input.slug)),
    survey: publicProcedure.input(z.object({ token: z.string().uuid() })).query(({ input }) => getLeadSurvey(input.token)),
    submitSurvey: publicProcedure.input(z.object({ token: z.string().uuid(), score: z.number().int().min(1).max(5), feedback: z.string().trim().max(1000).optional() })).mutation(({ input }) => submitLeadSurvey(input.token, input.score, input.feedback)),
    track: publicProcedure.input(trackingEventSchema).mutation(async ({ input }) => {
      await recordTrackingEvent(input);
      return { success: true };
    }),
  }),
  staff: router({
    users: staffProcedure.query(() => listStaffUsers()),
    leads: staffProcedure.query(() => listOperationsLeads()),
    lead: staffProcedure.input(z.object({ id: z.number().int().positive() })).query(({ input }) => getOperationsLead(input.id)),
    updateLead: staffProcedure.input(leadUpdateSchema).mutation(({ input, ctx }) => updateOperationsLead(input, ctx.user.id)),
    addNote: staffProcedure.input(z.object({ consultationId: z.number().int().positive(), body: z.string().trim().min(2).max(4000) })).mutation(({ input, ctx }) => addOperationsNote(input.consultationId, ctx.user.id, input.body)),
    queueLeadAutomations: staffProcedure.input(z.object({ consultationId: z.number().int().positive() })).mutation(({ input }) => queueLeadAutomations(input.consultationId)),
    messageQueue: staffProcedure.query(() => listMessageQueue()),
    updateMessageJob: staffProcedure.input(z.object({ id: z.number().int().positive(), status: messageJobStatusSchema, error: z.string().max(2000).optional() })).mutation(({ input }) => updateMessageJobStatus(input.id, input.status, input.error)),
    createSurvey: staffProcedure.input(z.object({ consultationId: z.number().int().positive() })).mutation(({ input }) => createLeadSurvey(input.consultationId)),
    onboardingToggle: staffProcedure.input(z.object({ consultationId: z.number().int().positive(), taskKey: z.string().min(2).max(48), completed: z.boolean() })).mutation(({ input }) => toggleOnboardingTask(input.consultationId, input.taskKey, input.completed)),
    notifications: staffProcedure.query(({ ctx }) => listAppNotifications(ctx.user.role as "agent" | "manager" | "admin")),
    readNotification: staffProcedure.input(z.object({ id: z.number().int().positive() })).mutation(({ input }) => markAppNotificationRead(input.id)),
  }),
  admin: router({
    consultations: adminProcedure.query(() => listOperationsLeads()),
    users: adminProcedure.query(() => listAllUsersForAdmin()),
    setUserRole: adminProcedure.input(z.object({ id: z.number().int().positive(), role: z.enum(["user", "agent", "manager", "admin"]) })).mutation(({ input }) => setUserRole(input.id, input.role)),
    updateConsultationStatus: adminProcedure.input(z.object({ id: z.number().int().positive(), status: z.enum(leadStatuses) })).mutation(({ input, ctx }) => updateOperationsLead(input, ctx.user.id)),
    analytics: adminProcedure.input(z.object({ days: z.number().int().min(1).max(365).default(30) })).query(({ input }) => getAnalytics(new Date(Date.now() - input.days * 24 * 60 * 60 * 1000))),
    advancedAnalytics: adminProcedure.query(() => getAdvancedAnalytics()),
    referralCodes: adminProcedure.query(() => listReferralCodes()),
    createReferralCode: adminProcedure.input(referralCodeInputSchema).mutation(({ input }) => createReferralCode(input)),
    setReferralCodeEnabled: adminProcedure.input(z.object({ id: z.number().int().positive(), enabled: z.boolean() })).mutation(({ input }) => setReferralCodeEnabled(input.id, input.enabled)),
    templates: adminProcedure.query(() => ensureMessageTemplates()),
    upsertTemplate: adminProcedure.input(messageTemplateInputSchema).mutation(({ input }) => upsertMessageTemplate(input)),
    content: adminProcedure.input(z.object({ type: contentTypeSchema.optional(), locale: z.string().min(2).max(8).default("ko") })).query(({ input }) => listContent(input.type, input.locale)),
    upsertContent: adminProcedure.input(contentInputSchema).mutation(({ input }) => upsertContent(input)),
    campaigns: adminProcedure.query(() => listCampaigns()),
    upsertCampaign: adminProcedure.input(campaignInputSchema).mutation(({ input }) => upsertCampaign(input)),
    settings: adminProcedure.query(async () => {
      const [kakaoChannelUrl, messagingProvider, heroTopEarning, heroAvgEarning, heroOfficeWorkerAvg] = await Promise.all([
        getSetting("kakaoChannelUrl"),
        getSetting("messagingProvider"),
        getSetting("heroTopEarning"),
        getSetting("heroAvgEarning"),
        getSetting("heroOfficeWorkerAvg"),
      ]);
      return {
        kakaoChannelUrl,
        messagingProvider,
        heroTopEarning,
        heroAvgEarning,
        heroOfficeWorkerAvg,
      };
    }),
    updateSettings: adminProcedure
      .input(
        z.object({
          kakaoChannelUrl: z.string().trim().url("카카오 채널 URL 형식을 확인해 주세요.").or(z.literal("")),
          messagingProvider: z.enum(["unconfigured", "solapi", "aligo", "twilio", "webhook"]).default("unconfigured"),
          heroTopEarning: z.string().trim().default(""),
          heroAvgEarning: z.string().trim().default(""),
          heroOfficeWorkerAvg: z.string().trim().default(""),
        })
      )
      .mutation(async ({ input }) => {
        await Promise.all([
          upsertSetting("kakaoChannelUrl", input.kakaoChannelUrl),
          upsertSetting("messagingProvider", input.messagingProvider),
          upsertSetting("heroTopEarning", input.heroTopEarning),
          upsertSetting("heroAvgEarning", input.heroAvgEarning),
          upsertSetting("heroOfficeWorkerAvg", input.heroOfficeWorkerAvg),
        ]);
      }),
  }),
});

export type AppRouter = typeof appRouter;
