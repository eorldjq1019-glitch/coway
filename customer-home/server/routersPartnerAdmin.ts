import { z } from "zod";
import { firebaseAdminProcedure, router } from "./_core/trpc.js";
import {
  ensureMessageTemplates,
  getPartnerAdvancedAnalytics,
  getPartnerAnalytics,
  getPartnerSiteSettings,
  listMessageQueue,
  listPartnerAppNotifications,
  markPartnerAppNotificationRead,
  updateMessageJobStatus,
  updatePartnerSiteSettings,
  upsertMessageTemplate,
} from "./db.js";
import {
  analyticsDaysInputSchema,
  messageTemplateInputSchema,
  partnerSiteSettingsInputSchema,
  updateMessageJobInputSchema,
} from "./partnerSchemas.js";

export const partnerAdminRouter = router({
  templates: firebaseAdminProcedure.query(() => ensureMessageTemplates()),

  upsertTemplate: firebaseAdminProcedure
    .input(messageTemplateInputSchema)
    .mutation(({ input }) => upsertMessageTemplate(input)),

  messageQueue: firebaseAdminProcedure.query(() => listMessageQueue()),

  updateMessageJob: firebaseAdminProcedure
    .input(updateMessageJobInputSchema)
    .mutation(({ input }) => updateMessageJobStatus(input.id, input.status, input.error)),

  analytics: firebaseAdminProcedure
    .input(analyticsDaysInputSchema)
    .query(({ input }) =>
      getPartnerAnalytics(new Date(Date.now() - input.days * 24 * 60 * 60 * 1000))
    ),

  advancedAnalytics: firebaseAdminProcedure.query(() => getPartnerAdvancedAnalytics()),

  notifications: firebaseAdminProcedure.query(({ ctx }) => {
    const role = ctx.user?.role === "super_admin" ? "admin" : (ctx.user?.role ?? "agent");
    return listPartnerAppNotifications(role as "agent" | "manager" | "admin");
  }),

  readNotification: firebaseAdminProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(({ input }) => markPartnerAppNotificationRead(input.id)),

  settings: firebaseAdminProcedure.query(() => getPartnerSiteSettings()),

  updateSettings: firebaseAdminProcedure
    .input(partnerSiteSettingsInputSchema)
    .mutation(({ input }) => updatePartnerSiteSettings(input)),
});
