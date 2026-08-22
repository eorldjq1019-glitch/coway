import { z } from "zod";
import {
  ensureMessageTemplates,
  getAdvancedAnalytics,
  getAnalytics,
  getSetting,
  leadStatuses,
  listAllUsersForAdmin,
  listCampaigns,
  listContent,
  listOperationsLeads,
  listReferralCodes,
  listReferralUsages,
  setUserRole,
  updateOperationsLead,
  upsertCampaign,
  upsertContent,
  upsertMessageTemplate,
  upsertSetting,
  approveConsultationAsPartner,
  rejectConsultationAsPartner,
  createReferralCode,
  setReferralCodeEnabled,
} from "./db.js";
import { adminProcedure, router } from "./_core/trpc.js";
import {
  campaignInputSchema,
  contentInputSchema,
  contentTypeSchema,
  messageTemplateInputSchema,
  referralCodeInputSchema,
} from "./partnersSchemas.js";

export const adminRouter = router({
  consultations: adminProcedure.query(() => listOperationsLeads()),
  users: adminProcedure.query(() => listAllUsersForAdmin()),
  setUserRole: adminProcedure
    .input(z.object({ id: z.string().min(1), role: z.enum(["user", "agent", "manager", "admin"]) }))
    .mutation(({ input }) => setUserRole(input.id, input.role)),
  updateConsultationStatus: adminProcedure
    .input(z.object({ id: z.string().min(1), status: z.enum(leadStatuses) }))
    .mutation(({ input, ctx }) => updateOperationsLead(input, ctx.user.id)),
  analytics: adminProcedure
    .input(z.object({ days: z.number().int().min(1).max(365).default(30) }))
    .query(({ input }) => getAnalytics(new Date(Date.now() - input.days * 24 * 60 * 60 * 1000))),
  advancedAnalytics: adminProcedure.query(() => getAdvancedAnalytics()),
  referralCodes: adminProcedure.query(() => listReferralCodes()),
  createReferralCode: adminProcedure
    .input(referralCodeInputSchema)
    .mutation(({ input }) => createReferralCode(input)),
  setReferralCodeEnabled: adminProcedure
    .input(z.object({ id: z.string().min(1), enabled: z.boolean() }))
    .mutation(({ input }) => setReferralCodeEnabled(input.id, input.enabled)),
  approvePartner: adminProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .mutation(({ input }) => approveConsultationAsPartner(input.consultationId)),
  rejectPartner: adminProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .mutation(async ({ input }) => {
      await rejectConsultationAsPartner(input.consultationId);
      return { success: true };
    }),
  referralPerformance: adminProcedure
    .input(z.object({ code: z.string().optional() }))
    .query(async ({ input }) => {
      const [codes, usages] = await Promise.all([listReferralCodes(), listReferralUsages(input.code)]);
      const usagesByCode = new Map<string, typeof usages>();
      for (const u of usages) {
        const list = usagesByCode.get(u.referralCode) ?? [];
        list.push(u);
        usagesByCode.set(u.referralCode, list);
      }
      const targetCodes = input.code ? codes.filter((c) => c.code === input.code) : codes;
      const codeLookup = new Map(codes.map((c) => [c.code, c]));
      const allKeys = Array.from(
        new Set([...targetCodes.map((c) => c.code), ...(input.code ? [input.code] : Array.from(usagesByCode.keys()))])
      );
      return allKeys
        .map((codeKey) => {
          const meta = codeLookup.get(codeKey);
          const itemUsages = usagesByCode.get(codeKey) ?? [];
          const totalMonthly = itemUsages.reduce((sum, u) => sum + (Number(u.monthlyTotal) || 0), 0);
          return {
            code: codeKey,
            label: meta?.label ?? codeKey,
            ownerName: meta?.ownerName ?? null,
            enabled: meta?.enabled ?? true,
            usageCount: itemUsages.length,
            totalMonthly,
            recentUsages: itemUsages.slice(0, 5),
            createdAt: meta?.createdAt ?? null,
          };
        })
        .sort((a, b) => b.usageCount - a.usageCount || b.totalMonthly - a.totalMonthly);
    }),
  templates: adminProcedure.query(() => ensureMessageTemplates()),
  upsertTemplate: adminProcedure
    .input(messageTemplateInputSchema)
    .mutation(({ input }) => upsertMessageTemplate(input)),
  content: adminProcedure
    .input(z.object({ type: contentTypeSchema.optional(), locale: z.string().min(2).max(8).default("ko") }))
    .query(({ input }) => listContent(input.type, input.locale)),
  upsertContent: adminProcedure.input(contentInputSchema).mutation(({ input }) => upsertContent(input)),
  campaigns: adminProcedure.query(() => listCampaigns()),
  upsertCampaign: adminProcedure.input(campaignInputSchema).mutation(({ input }) => upsertCampaign(input)),
  settings: adminProcedure.query(async () => {
    const [kakaoChannelUrl, messagingProvider, heroTopEarning, heroAvgEarning, heroOfficeWorkerAvg] =
      await Promise.all([
        getSetting("kakaoChannelUrl"),
        getSetting("messagingProvider"),
        getSetting("heroTopEarning"),
        getSetting("heroAvgEarning"),
        getSetting("heroOfficeWorkerAvg"),
      ]);
    return { kakaoChannelUrl, messagingProvider, heroTopEarning, heroAvgEarning, heroOfficeWorkerAvg };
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
});
