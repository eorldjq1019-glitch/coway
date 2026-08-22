import { nanoid } from "nanoid";
import { parse as parseCookie } from "cookie";
import { randomBytes } from "crypto";
import { createHeartbeatJob, deleteHeartbeatJob, updateHeartbeatJob } from "./_core/heartbeat.js";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { COOKIE_NAME } from "../shared/const.js";
import { createAuditLog, createCatalogTag, createMarkerClick, createMediaAsset, createScheduledPublication, getActiveSharedRentalPlan, getConsultationRequestByPortalToken, getConsultationRequestByIdempotencyKey, getConversionFunnelStats, getMarkerClickStats, getPublishedSceneProductOrders, getCatalogTagUsage, listAuditLogs, listCatalogTags, listMediaAssets, createPublicationVersion, listPublicationVersions, updatePublicationVersionStatus, listOperatorNotifications, listOperationNotes, createOperationNote, listScheduledPublicationRuns, listScheduledPublications, createConsultationRequest, listConsultationRequests, touchConsultationPortal, updateConsultationRequest, createConsultationActivity, listConsultationActivities, createCustomerNotificationJob, listCustomerNotificationJobs, updateCustomerNotificationJob, createInstallationAssessment, listInstallationAssessments, updateInstallationAssessment, createConsultationQuote, listConsultationQuotes, updateConsultationQuote, createPrivacyRequest, listPrivacyRequests, updatePrivacyRequest, createPromotionRule, listPromotionRules, updatePromotionRule, createProductCompatibilityRule, listProductCompatibilityRules, updateProductCompatibilityRule, createConversionExperiment, listConversionExperiments, updateConversionExperiment, createConsultationQualityReview, listConsultationQualityReviews, createOrganizationUnit, listOrganizationUnits, createBusinessAccount, listBusinessAccounts, createContractHandoff, listContractHandoffs, updateContractHandoff, createIntegrationSyncJob, listIntegrationSyncJobs, updateIntegrationSyncJob, createOperationalIncident, listOperationalIncidents, updateOperationalIncident, createRecoveryDrill, listRecoveryDrills, updateRecoveryDrill, addScheduledPublicationRun, getScheduledPublicationByTaskUid, updateScheduledPublicationRun, updateScheduledPublicationStatus, createSharedRentalPlan, upsertSceneProductOrders, updateCatalogTag, getPublishedProducts, listAllAdminProducts, upsertProductCatalogItem, deleteProductCatalogItem, getSystemConfig, setSystemConfig, listPublicSystemConfigs, listAllSystemConfigs, updateConsultationLeadStage, listUsers, updateUserRole, getUserByOpenId, validateReferralCode, recordReferralUsage, listOperationsLeads, listStaffUsers, getOperationsLead, updateOperationsLead, addOperationsNote, createLeadSurvey, approveConsultationAsPartner, rejectConsultationAsPartner, listReferralCodes, createReferralCode, setReferralCodeEnabled, listReferralUsages, listContent, upsertContent, listCampaigns, getCampaign, upsertCampaign, ensureMessageTemplates, upsertMessageTemplate, listMessageQueue, updateMessageJobStatus, getPartnerAnalytics, getPartnerAdvancedAnalytics, listPartnerAppNotifications, markPartnerAppNotificationRead, getPartnerSiteSettings, updatePartnerSiteSettings, listHeroSlides, upsertHeroSlide, deleteHeroSlide, listCareerCards, upsertCareerCard, deleteCareerCard } from "./db.js";
import { leadUpdateSchema, referralCodeInputSchema } from "./db/partnerTypes.js";
import { contentTypeSchema, contentInputSchema, campaignInputSchema } from "./db/partnerContentSchemas.js";
import { storageGetSignedUrl, storagePut } from "./storage.js";
import { generateImage } from "./_core/imageGeneration.js";
import { assertRateLimit } from "./rateLimit.js";
import { getSessionCookieOptions } from "./_core/cookies.js";
import { systemRouter } from "./_core/systemRouter.js";
import { ENV } from "./_core/env.js";
import { firebaseAdminProcedure, firebaseAuthedProcedure, publicProcedure, router, superAdminProcedure } from "./_core/trpc.js";
import { messageTemplateInputSchema, updateMessageJobInputSchema, analyticsDaysInputSchema, partnerSiteSettingsInputSchema } from "./partnerSchemas.js";

export const appRouter = router({
  system: systemRouter,
  products: router({
    published: publicProcedure.query(() => getPublishedProducts()),
    adminList: firebaseAdminProcedure.query(() => listAllAdminProducts()),
    upsert: firebaseAdminProcedure.input(z.object({
      id: z.string().min(1).max(96),
      sceneId: z.string().min(1).max(64),
      name: z.string().min(1).max(160),
      category: z.string().min(1).max(96),
      model: z.string().min(1).max(160),
      manufacturerModelNumber: z.string().max(160).optional(),
      powerConsumption: z.string().max(96).optional(),
      powerValue: z.number().int().optional(),
      powerUnit: z.enum(["W", "kWh/월", "kWh/년"]).optional(),
      installationConditions: z.string().max(255).optional(),
      badge: z.enum(["추천", "베스트"]).optional(),
      image: z.string().min(1).max(1024),
      specs: z.tuple([z.string(), z.string()]),
      description: z.string().max(2000).optional(),
      monthlyFee: z.number().int().nonnegative(),
      rentalPlans: z.record(z.string(), z.number().int().nonnegative()).optional(),
      placementLabel: z.string().max(160).optional(),
      size: z.string().max(128).default("clamp(130px, 17vw, 260px)"),
      tags: z.array(z.string().max(96)).optional(),
      visible: z.boolean().default(true),
      sortOrder: z.number().int().default(0),
      positions: z.object({
        desktop: z.object({ left: z.number(), top: z.number() }).optional(),
        tablet: z.object({ left: z.number(), top: z.number() }).optional(),
        mobile: z.object({ left: z.number(), top: z.number() }).optional(),
      }).optional(),
    })).mutation(async ({ input, ctx }) => {
      const { rentalPlans, positions, specs, tags, visible, ...baseProduct } = input;
      await upsertProductCatalogItem(
        {
          ...baseProduct,
          manufacturerModelNumber: baseProduct.manufacturerModelNumber ?? null,
          powerConsumption: baseProduct.powerConsumption ?? null,
          powerValue: baseProduct.powerValue ?? null,
          powerUnit: baseProduct.powerUnit ?? null,
          installationConditions: baseProduct.installationConditions ?? null,
          badge: baseProduct.badge ?? null,
          description: baseProduct.description ?? null,
          placementLabel: baseProduct.placementLabel ?? null,
          specsJson: specs,
          tagsJson: tags || [],
          visible: visible ? 1 : 0,
        },
        rentalPlans,
        positions
      );
      const actorId = ctx.user?.openId ?? "firebase-admin";
      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: "product.upsert",
        entityType: "product",
        entityId: input.id,
        afterJson: input,
      });
      return { success: true };
    }),
    delete: firebaseAdminProcedure.input(z.object({ id: z.string().min(1).max(96) })).mutation(async ({ input, ctx }) => {
      await deleteProductCatalogItem(input.id);
      const actorId = ctx.user?.openId ?? "firebase-admin";
      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: "product.delete",
        entityType: "product",
        entityId: input.id,
      });
      return { success: true };
    }),
  }),
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  analytics: router({
    markerClick: publicProcedure.input(z.object({ productId: z.string().min(1).max(96), sceneId: z.string().min(1).max(64), sessionId: z.string().min(8).max(128) })).mutation(async ({ input }) => {
      await assertRateLimit(`markerClick:${input.sessionId}`, { maxRequests: 60, windowMs: 60 * 1000 });
      await createMarkerClick(input);
      return { success: true } as const;
    }),
    markerStats: firebaseAdminProcedure.input(z.object({ period: z.enum(["day", "week", "month"]).default("week") })).query(({ input }) => getMarkerClickStats(input.period)),
  }),
  consultations: router({
    create: publicProcedure.input(z.object({
      idempotencyKey: z.string().uuid().optional(),
      name: z.string().trim().min(1).max(120),
      phone: z.string().trim().min(7).max(40),
      email: z.string().email().max(320).optional(),
      preferredAt: z.string().datetime(),
      timezone: z.string().max(64).default("Asia/Seoul"),
      planJson: z.object({
        productIds: z.array(z.string().max(96)).max(30),
        monthlyTotal: z.number().int().nonnegative(),
        term: z.string().max(16).optional(),
        budget: z.string().max(24).optional(),
      }),
      referralCode: z.string().trim().max(32).optional(),
      sourceToken: z.string().max(32).optional(),
      preferredChannel: z.enum(["kakao", "sms", "email", "phone"]).default("phone"),
      marketingConsent: z.boolean().default(false),
      consent: z.literal(true),
    })).mutation(async ({ input, ctx }) => {
      const ip = (ctx.req.ip || "unknown").split(",")[0].trim();
      await assertRateLimit(`consultation:${ip}`, { maxRequests: 5, windowMs: 15 * 60 * 1000 });

      if (input.idempotencyKey) {
        const existing = await getConsultationRequestByIdempotencyKey(input.idempotencyKey);
        if (existing) {
          return {
            id: existing.id,
            portalToken: existing.portalToken ?? "",
            portalExpiresAt: existing.portalExpiresAt ?? null,
          };
        }
      }

      const cleanedPhone = input.phone.replace(/[^0-9+\-]/g, "");
      if (cleanedPhone.length < 7) throw new Error("올바른 전화번호를 입력해 주세요.");
      const preferredAt = new Date(input.preferredAt);
      if (preferredAt.getTime() <= Date.now()) throw new Error("상담 희망 시간은 현재 이후여야 합니다.");
      const now = new Date();
      const portalToken = randomBytes(24).toString("base64url");
      const id = await createConsultationRequest({
        idempotencyKey: input.idempotencyKey ?? null,
        name: input.name,
        phone: cleanedPhone,
        email: input.email?.trim().toLowerCase() ?? null,
        preferredAt,
        timezone: input.timezone,
        planJson: input.planJson,
        sourceToken: input.sourceToken ?? null,
        portalToken,
        portalExpiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
        consentAt: now,
        status: "new",
        leadStage: "new",
        priority: "normal",
        preferredChannel: input.preferredChannel,
        marketingConsentAt: input.marketingConsent ? now : null,
        origin: "home_tour",
        contractReadiness: "consultation",
        slaDueAt: new Date(now.getTime() + 4 * 60 * 60 * 1000),
      });
      await createConsultationActivity({
        consultationId: id,
        type: "created",
        channel: "internal",
        body: "홈 투어에서 상담 신청이 접수되었습니다.",
        metadataJson: { preferredChannel: input.preferredChannel, marketingConsent: input.marketingConsent },
      });

      if (input.referralCode) {
        try {
          const validation = await validateReferralCode(input.referralCode);
          if (validation.valid) {
            await recordReferralUsage({
              referralCode: input.referralCode,
              consultationId: id,
              customerName: input.name,
              monthlyTotal: input.planJson.monthlyTotal,
              productIds: input.planJson.productIds,
            });
          }
        } catch {
          // If referral tracking fails, silently ignore so consultation creation is not blocked
        }
      }

      return { id, portalToken, portalExpiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000) };
    }),
    portal: router({
      get: publicProcedure.input(z.object({ token: z.string().min(24).max(48) })).query(async ({ input, ctx }) => {
        const ip = (ctx.req.ip || "unknown").split(",")[0].trim();
        await assertRateLimit(`portal-view:${ip}`, { maxRequests: 30, windowMs: 60 * 1000 });
        const request = await getConsultationRequestByPortalToken(input.token);
        if (!request) throw new Error("유효하지 않거나 만료된 고객 포털 링크입니다.");
        await touchConsultationPortal(request.id);
        return {
          id: request.id,
          name: request.name,
          leadStage: request.leadStage,
          status: request.status,
          preferredAt: request.preferredAt,
          planJson: request.planJson,
          preferredChannel: request.preferredChannel,
        };
      }),
      reschedule: publicProcedure.input(z.object({ token: z.string().min(24).max(48), preferredAt: z.string().datetime(), timezone: z.string().max(64).default("Asia/Seoul") })).mutation(async ({ input, ctx }) => {
        const ip = (ctx.req.ip || "unknown").split(",")[0].trim();
        await assertRateLimit(`portal-reschedule:${ip}`, { maxRequests: 10, windowMs: 15 * 60 * 1000 });
        const request = await getConsultationRequestByPortalToken(input.token);
        if (!request) throw new Error("유효하지 않거나 만료된 고객 포털 링크입니다.");
        const preferredAt = new Date(input.preferredAt);
        if (preferredAt.getTime() <= Date.now()) throw new Error("상담 희망 시간은 현재 이후여야 합니다.");
        await updateConsultationRequest(request.id, { preferredAt, timezone: input.timezone, status: "scheduled", leadStage: "consulting", nextActionAt: preferredAt });
        await createConsultationActivity({ consultationId: request.id, type: "contact_attempt", channel: "internal", body: "고객 포털에서 상담 시간을 변경했습니다.", metadataJson: { preferredAt } });
        return { success: true };
      }),
    }),
  }),
  adminOps: router({
    consultationRequests: firebaseAdminProcedure.input(z.object({ stage: z.enum(["new", "qualified", "consulting", "quote_sent", "installation_review", "won", "lost", "on_hold"]).optional(), assigneeId: z.string().max(128).optional(), overdueOnly: z.boolean().optional() }).optional()).query(({ input }) => listConsultationRequests(input)),
    consultationActivities: firebaseAdminProcedure.input(z.object({ consultationId: z.string().min(1) })).query(({ input }) => listConsultationActivities(input.consultationId)),
    customerNotificationJobs: firebaseAdminProcedure.input(z.object({ consultationId: z.string().min(1).optional() }).optional()).query(({ input }) => listCustomerNotificationJobs(input?.consultationId)),
    updateConsultationRequest: firebaseAdminProcedure.input(z.object({ id: z.string().min(1), status: z.enum(["new", "contacted", "scheduled", "completed", "cancelled"]).optional(), leadStage: z.enum(["new", "qualified", "consulting", "quote_sent", "installation_review", "won", "lost", "on_hold"]).optional(), priority: z.enum(["low", "normal", "high", "urgent"]).optional(), assigneeId: z.string().max(128).nullable().optional(), assigneeName: z.string().max(160).nullable().optional(), nextActionAt: z.string().datetime().nullable().optional(), slaDueAt: z.string().datetime().nullable().optional(), preferredChannel: z.enum(["kakao", "sms", "email", "phone"]).optional(), operatorNote: z.string().max(4000).nullable().optional() })).mutation(async ({ input, ctx }) => { const { id, nextActionAt, slaDueAt, leadStage, assigneeId, assigneeName, ...patch } = input; const update = { ...patch, ...(leadStage ? { leadStage } : {}), ...(assigneeId !== undefined ? { assigneeId } : {}), ...(assigneeName !== undefined ? { assigneeName } : {}), ...(nextActionAt !== undefined ? { nextActionAt: nextActionAt ? new Date(nextActionAt) : null } : {}), ...(slaDueAt !== undefined ? { slaDueAt: slaDueAt ? new Date(slaDueAt) : null } : {}) }; await updateConsultationRequest(id, update); const actorId = ctx.user?.openId ?? "firebase-admin"; if (leadStage) await createConsultationActivity({ consultationId: id, type: "stage_changed", channel: "internal", actorId, body: `리드 단계를 ${leadStage}(으)로 변경했습니다.`, metadataJson: { leadStage } }); if (assigneeId !== undefined) await createConsultationActivity({ consultationId: id, type: "assigned", channel: "internal", actorId, body: assigneeName ? `${assigneeName}에게 담당 배정했습니다.` : "담당 배정을 변경했습니다.", metadataJson: { assigneeId, assigneeName } }); await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "consultation.update", entityType: "consultation_request", entityId: String(id), afterJson: update }); return { success: true }; }),
    addConsultationActivity: firebaseAdminProcedure.input(z.object({ consultationId: z.string().min(1), type: z.enum(["contact_attempt", "note", "quote", "reminder", "installation_review", "contract_ready"]), channel: z.enum(["internal", "kakao", "sms", "email", "phone"]).default("internal"), body: z.string().min(1).max(4000), dueAt: z.string().datetime().optional() })).mutation(async ({ input, ctx }) => { const actorId = ctx.user?.openId ?? "firebase-admin"; await createConsultationActivity({ ...input, actorId, dueAt: input.dueAt ? new Date(input.dueAt) : null }); return { success: true }; }),
    createCustomerNotification: firebaseAdminProcedure.input(z.object({ consultationId: z.string().min(1), channel: z.enum(["kakao", "sms", "email"]), templateKey: z.string().min(1).max(96), payloadJson: z.record(z.string(), z.unknown()), scheduledAt: z.string().datetime().optional() })).mutation(async ({ input, ctx }) => { const actorId = ctx.user?.openId ?? "firebase-admin"; const id = await createCustomerNotificationJob({ ...input, payloadJson: input.payloadJson, scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null, status: input.scheduledAt ? "scheduled" : "draft", createdBy: actorId }); await createConsultationActivity({ consultationId: input.consultationId, type: "reminder", channel: input.channel, actorId, body: `${input.channel} 알림을 준비했습니다.`, metadataJson: { jobId: id, templateKey: input.templateKey } }); return { id, status: input.scheduledAt ? "scheduled" : "draft" }; }),
    updateCustomerNotification: firebaseAdminProcedure.input(z.object({ id: z.string().min(1), status: z.enum(["draft", "scheduled", "queued", "sent", "failed", "cancelled"]), failureReason: z.string().max(2000).nullable().optional() })).mutation(async ({ input }) => { await updateCustomerNotificationJob(input.id, { status: input.status, failureReason: input.failureReason ?? null, ...(input.status === "sent" ? { sentAt: new Date() } : {}) }); return { success: true }; }),
    installationAssessments: firebaseAdminProcedure.input(z.object({ consultationId: z.string().min(1).optional() }).optional()).query(({ input }) => listInstallationAssessments(input?.consultationId)),
    createInstallationAssessment: firebaseAdminProcedure.input(z.object({ consultationId: z.string().min(1), regionCode: z.string().max(32).optional(), serviceable: z.boolean().default(false), firstAvailableAt: z.string().datetime().optional(), checklistJson: z.record(z.string(), z.unknown()) })).mutation(async ({ input, ctx }) => { const actorId = ctx.user?.openId ?? "firebase-admin"; const id = await createInstallationAssessment({ consultationId: input.consultationId, regionCode: input.regionCode ?? null, serviceable: input.serviceable ? 1 : 0, firstAvailableAt: input.firstAvailableAt ? new Date(input.firstAvailableAt) : null, status: "pending", checklistJson: input.checklistJson, reviewedBy: null, reviewedAt: null }); await updateConsultationRequest(input.consultationId, { leadStage: "installation_review", contractReadiness: "consultation" }); await createConsultationActivity({ consultationId: input.consultationId, type: "installation_review", channel: "internal", actorId, body: "설치 사전 진단을 시작했습니다.", metadataJson: input.checklistJson }); return { id }; }),
    updateInstallationAssessment: firebaseAdminProcedure.input(z.object({ id: z.string().min(1), status: z.enum(["pending", "reviewing", "approved", "needs_visit", "not_serviceable"]), serviceable: z.boolean().optional(), firstAvailableAt: z.string().datetime().nullable().optional(), checklistJson: z.record(z.string(), z.unknown()).optional() })).mutation(async ({ input, ctx }) => { const { id, serviceable, firstAvailableAt, ...rest } = input; await updateInstallationAssessment(id, { ...rest, ...(serviceable !== undefined ? { serviceable: serviceable ? 1 : 0 } : {}), ...(firstAvailableAt !== undefined ? { firstAvailableAt: firstAvailableAt ? new Date(firstAvailableAt) : null } : {}), reviewedBy: ctx.user?.openId ?? "firebase-admin", reviewedAt: new Date() }); return { success: true }; }),
    consultationQuotes: firebaseAdminProcedure.input(z.object({ consultationId: z.string().min(1).optional() }).optional()).query(({ input }) => listConsultationQuotes(input?.consultationId)),
    createConsultationQuote: firebaseAdminProcedure.input(z.object({ consultationId: z.string().min(1), monthlyTotal: z.number().int().nonnegative(), quoteJson: z.record(z.string(), z.unknown()), expiresAt: z.string().datetime().optional() })).mutation(async ({ input, ctx }) => { const actorId = ctx.user?.openId ?? "firebase-admin"; const id = await createConsultationQuote({ consultationId: input.consultationId, versionNo: Math.floor(Date.now() / 1000), status: "draft", quoteJson: input.quoteJson, monthlyTotal: input.monthlyTotal, expiresAt: input.expiresAt ? new Date(input.expiresAt) : null, createdBy: actorId }); await updateConsultationRequest(input.consultationId, { leadStage: "quote_sent", contractReadiness: "quote_ready" }); await createConsultationActivity({ consultationId: input.consultationId, type: "quote", channel: "internal", actorId, body: "상담 견적 초안을 생성했습니다.", metadataJson: { quoteId: id, monthlyTotal: input.monthlyTotal } }); return { id }; }),
    updateConsultationQuote: firebaseAdminProcedure.input(z.object({ id: z.string().min(1), status: z.enum(["draft", "sent", "accepted", "expired", "superseded"]) })).mutation(async ({ input }) => { await updateConsultationQuote(input.id, { status: input.status, ...(input.status === "sent" ? { sentAt: new Date() } : {}) }); return { success: true }; }),
    privacyRequests: firebaseAdminProcedure.query(() => listPrivacyRequests()),
    createPrivacyRequest: publicProcedure.input(z.object({ consultationId: z.string().min(1).optional(), portalToken: z.string().min(24).max(48).optional(), requestType: z.enum(["access", "delete", "anonymize", "marketing_opt_out"]), requesterEmail: z.string().email().max(320).optional(), requesterPhone: z.string().min(7).max(40).optional() })).mutation(async ({ input, ctx }) => {
      const ip = (ctx.req.ip || "unknown").split(",")[0].trim();
      await assertRateLimit(`privacy-request:${ip}`, { maxRequests: 5, windowMs: 15 * 60 * 1000 });
      if (!input.requesterEmail && !input.requesterPhone) throw new Error("이메일 또는 전화번호를 입력해 주세요.");
      let targetConsultationId: string | null = input.consultationId ?? null;
      if (input.portalToken) {
        const req = await getConsultationRequestByPortalToken(input.portalToken);
        if (req) targetConsultationId = req.id;
      }
      const id = await createPrivacyRequest({ consultationId: targetConsultationId, requestType: input.requestType, requesterEmail: input.requesterEmail?.toLowerCase() ?? null, requesterPhone: input.requesterPhone ?? null, dueAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) });
      return { id };
    }),
    updatePrivacyRequest: firebaseAdminProcedure.input(z.object({ id: z.string().min(1), status: z.enum(["received", "verifying", "completed", "rejected"]) })).mutation(async ({ input, ctx }) => { await updatePrivacyRequest(input.id, { status: input.status, ...(input.status === "completed" ? { resolvedBy: ctx.user?.openId ?? "firebase-admin", resolvedAt: new Date() } : {}) }); return { success: true }; }),
    promotionRules: firebaseAdminProcedure.query(() => listPromotionRules()),
    createPromotionRule: firebaseAdminProcedure.input(z.object({ name: z.string().min(1).max(160), description: z.string().max(2000).optional(), priority: z.number().int().min(1).max(999).default(100), conditionsJson: z.record(z.string(), z.unknown()), benefitJson: z.record(z.string(), z.unknown()), startsAt: z.string().datetime().optional(), endsAt: z.string().datetime().optional() })).mutation(async ({ input, ctx }) => { const id = await createPromotionRule({ ...input, description: input.description ?? null, status: "draft", startsAt: input.startsAt ? new Date(input.startsAt) : null, endsAt: input.endsAt ? new Date(input.endsAt) : null, createdBy: ctx.user?.openId ?? "firebase-admin" }); return { id }; }),
    updatePromotionRule: firebaseAdminProcedure.input(z.object({ id: z.string().min(1), status: z.enum(["draft", "active", "paused", "expired"]).optional(), priority: z.number().int().min(1).max(999).optional() })).mutation(async ({ input }) => { const { id, ...patch } = input; await updatePromotionRule(id, patch); return { success: true }; }),
    compatibilityRules: publicProcedure.query(() => listProductCompatibilityRules(true)),
    adminCompatibilityRules: firebaseAdminProcedure.query(() => listProductCompatibilityRules(false)),
    createCompatibilityRule: firebaseAdminProcedure.input(z.object({ name: z.string().min(1).max(160), ruleType: z.enum(["compatible", "recommended", "requires_review", "excluded"]), productIds: z.array(z.string().min(1).max(96)).min(2).max(12), message: z.string().min(1).max(1000) })).mutation(async ({ input, ctx }) => { const id = await createProductCompatibilityRule({ ...input, active: 1, createdBy: ctx.user?.openId ?? "firebase-admin" }); return { id }; }),
    updateCompatibilityRule: firebaseAdminProcedure.input(z.object({ id: z.string().min(1), active: z.boolean().optional(), ruleType: z.enum(["compatible", "recommended", "requires_review", "excluded"]).optional() })).mutation(async ({ input }) => { const { id, active, ...patch } = input; await updateProductCompatibilityRule(id, { ...patch, ...(active !== undefined ? { active: active ? 1 : 0 } : {}) }); return { success: true }; }),
    conversionExperiments: firebaseAdminProcedure.query(() => listConversionExperiments()),
    conversionFunnel: firebaseAdminProcedure.input(z.object({ period: z.enum(["week", "month"]).default("week") })).query(({ input }) => getConversionFunnelStats(input.period)),
    createConversionExperiment: firebaseAdminProcedure.input(z.object({ name: z.string().min(1).max(160), target: z.string().min(1).max(96), variantsJson: z.record(z.string(), z.unknown()), goalEvent: z.string().min(1).max(96), startsAt: z.string().datetime().optional(), endsAt: z.string().datetime().optional() })).mutation(async ({ input, ctx }) => { const id = await createConversionExperiment({ ...input, status: "draft", startsAt: input.startsAt ? new Date(input.startsAt) : null, endsAt: input.endsAt ? new Date(input.endsAt) : null, createdBy: ctx.user?.openId ?? "firebase-admin" }); return { id }; }),
    updateConversionExperiment: firebaseAdminProcedure.input(z.object({ id: z.string().min(1), status: z.enum(["draft", "running", "paused", "completed"]) })).mutation(async ({ input }) => { await updateConversionExperiment(input.id, { status: input.status }); return { success: true }; }),
    qualityReviews: firebaseAdminProcedure.input(z.object({ consultationId: z.string().min(1).optional() }).optional()).query(({ input }) => listConsultationQualityReviews(input?.consultationId)),
    createQualityReview: firebaseAdminProcedure.input(z.object({ consultationId: z.string().min(1), score: z.number().int().min(1).max(5), checklistJson: z.record(z.string(), z.unknown()), coachingNote: z.string().max(2000).optional() })).mutation(async ({ input, ctx }) => { const id = await createConsultationQualityReview({ ...input, reviewerId: ctx.user?.openId ?? "firebase-admin", coachingNote: input.coachingNote ?? null }); return { id }; }),
    organizationUnits: firebaseAdminProcedure.query(() => listOrganizationUnits()),
    createOrganizationUnit: firebaseAdminProcedure.input(z.object({ name: z.string().min(1).max(160), unitType: z.enum(["headquarters", "branch", "partner", "dealer"]), code: z.string().min(2).max(48) })).mutation(async ({ input }) => ({ id: await createOrganizationUnit({ ...input, parentId: null, active: 1 }) })),
    businessAccounts: firebaseAdminProcedure.query(() => listBusinessAccounts()),
    createBusinessAccount: firebaseAdminProcedure.input(z.object({ companyName: z.string().min(1).max(200), contactName: z.string().min(1).max(120), contactEmail: z.string().email().optional(), contactPhone: z.string().min(7).max(40).optional(), organizationUnitId: z.string().min(1).optional() })).mutation(async ({ input }) => ({ id: await createBusinessAccount({ ...input, businessNumber: null, organizationUnitId: input.organizationUnitId ?? null, contactEmail: input.contactEmail ?? null, contactPhone: input.contactPhone ?? null, status: "prospect" }) })),
    contractHandoffs: firebaseAdminProcedure.query(() => listContractHandoffs()),
    createContractHandoff: firebaseAdminProcedure.input(z.object({ consultationId: z.string().min(1).optional(), quoteId: z.string().min(1).optional(), payloadJson: z.record(z.string(), z.unknown()) })).mutation(async ({ input, ctx }) => ({ id: await createContractHandoff({ consultationId: input.consultationId ?? null, quoteId: input.quoteId ?? null, status: "ready_for_provider", providerKey: null, payloadJson: input.payloadJson, createdBy: ctx.user?.openId ?? "firebase-admin" }) })),
    updateContractHandoff: firebaseAdminProcedure.input(z.object({ id: z.string().min(1), status: z.enum(["not_ready", "ready_for_provider", "provider_connected", "sent", "signed", "void"]) })).mutation(async ({ input }) => { await updateContractHandoff(input.id, { status: input.status }); return { success: true }; }),
    integrationSyncJobs: firebaseAdminProcedure.query(() => listIntegrationSyncJobs()),
    createIntegrationSyncJob: firebaseAdminProcedure.input(z.object({ connector: z.string().min(1).max(96), entityType: z.string().min(1).max(96), entityId: z.string().min(1).max(128), action: z.string().min(1).max(96), payloadJson: z.record(z.string(), z.unknown()) })).mutation(async ({ input }) => ({ id: await createIntegrationSyncJob({ ...input, status: "pending", attemptCount: 0, lastError: null, nextRetryAt: null }) })),
    updateIntegrationSyncJob: firebaseAdminProcedure.input(z.object({ id: z.string().min(1), status: z.enum(["pending", "retrying", "succeeded", "failed", "paused"]), lastError: z.string().max(2000).nullable().optional() })).mutation(async ({ input }) => { await updateIntegrationSyncJob(input.id, { status: input.status, lastError: input.lastError ?? null }); return { success: true }; }),
    operationalIncidents: firebaseAdminProcedure.query(() => listOperationalIncidents()),
    createOperationalIncident: firebaseAdminProcedure.input(z.object({ title: z.string().min(1).max(200), severity: z.enum(["low", "medium", "high", "critical"]), affectedService: z.string().min(1).max(120), details: z.string().max(4000).optional() })).mutation(async ({ input }) => ({ id: await createOperationalIncident({ ...input, status: "open", ownerId: null, details: input.details ?? null }) })),
    updateOperationalIncident: firebaseAdminProcedure.input(z.object({ id: z.string().min(1), status: z.enum(["open", "investigating", "mitigated", "resolved"]) })).mutation(async ({ input }) => { await updateOperationalIncident(input.id, { status: input.status, ...(input.status === "resolved" ? { resolvedAt: new Date() } : {}) }); return { success: true }; }),
    recoveryDrills: firebaseAdminProcedure.query(() => listRecoveryDrills()),
    createRecoveryDrill: firebaseAdminProcedure.input(z.object({ scope: z.string().min(1).max(160), targetRpoMinutes: z.number().int().min(1).max(10080).default(1440), targetRtoMinutes: z.number().int().min(1).max(10080).default(240) })).mutation(async ({ input }) => ({ id: await createRecoveryDrill({ ...input, status: "planned", evidenceJson: null, performedBy: null, performedAt: null }) })),
    updateRecoveryDrill: firebaseAdminProcedure.input(z.object({ id: z.string().min(1), status: z.enum(["planned", "running", "passed", "failed"]) })).mutation(async ({ input, ctx }) => { await updateRecoveryDrill(input.id, { status: input.status, ...(input.status === "passed" || input.status === "failed" ? { performedBy: ctx.user?.openId ?? "firebase-admin", performedAt: new Date() } : {}) }); return { success: true }; }),
    sceneOrders: publicProcedure.input(z.object({ sceneId: z.string().max(64).optional() })).query(({ input }) => getPublishedSceneProductOrders(input.sceneId)),
    saveSceneOrder: firebaseAdminProcedure.input(z.object({ sceneId: z.string().max(64), productIds: z.array(z.string().max(96)).min(1), status: z.enum(["draft", "published"]).default("draft") })).mutation(async ({ input, ctx }) => { const actorId = ctx.user?.openId ?? "firebase-admin"; const rows = input.productIds.map((productId, index) => ({ sceneId: input.sceneId, productId, sortOrder: index, status: input.status, updatedBy: actorId } as const)); await upsertSceneProductOrders(rows); await createPublicationVersion({ sceneId: input.sceneId, versionNo: Math.floor(Date.now() / 1000), status: input.status === "published" ? "published" : "draft", productIds: input.productIds, createdBy: actorId, publishedAt: input.status === "published" ? new Date() : null }); await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: input.status === "published" ? "scene_order.publish" : "scene_order.update", entityType: "scene", entityId: input.sceneId, afterJson: { productIds: input.productIds, status: input.status } }); return { success: true }; }),
    auditLogs: firebaseAdminProcedure.input(z.object({ actorId: z.string().optional(), action: z.string().optional(), entityType: z.string().optional(), from: z.string().datetime().optional(), to: z.string().datetime().optional(), limit: z.number().int().min(1).max(200).default(100) })).query(({ input }) => listAuditLogs({ ...input, from: input.from ? new Date(input.from) : undefined, to: input.to ? new Date(input.to) : undefined })),
    scheduledPublications: firebaseAdminProcedure.query(({ ctx }) => listScheduledPublications(ctx.user?.openId)),
    scheduledRuns: firebaseAdminProcedure.input(z.object({ taskUid: z.string().optional() }).optional()).query(({ input }) => listScheduledPublicationRuns(input?.taskUid)),
    cancelScheduledPublication: firebaseAdminProcedure.input(z.object({ taskUid: z.string().max(65) })).mutation(async ({ input, ctx }) => { const cookie = parseCookie(ctx.req.headers.cookie ?? "")[COOKIE_NAME] ?? ""; const publication = await getScheduledPublicationByTaskUid(input.taskUid); if (!publication || publication.status !== "scheduled") throw new Error("취소할 수 없는 예약 작업입니다."); await deleteHeartbeatJob(input.taskUid, cookie); await updateScheduledPublicationStatus(input.taskUid, "cancelled"); await createAuditLog({ actorId: ctx.user?.openId ?? "firebase-admin", actorEmail: ctx.user?.email ?? null, action: "publication.cancel", entityType: "scene", entityId: publication.sceneId, beforeJson: publication, afterJson: { status: "cancelled" } }); return { success: true }; }),
    reschedulePublication: firebaseAdminProcedure.input(z.object({ taskUid: z.string().max(65), publishAt: z.string().datetime(), timezone: z.string().max(64).default("Asia/Seoul") })).mutation(async ({ input, ctx }) => { const cookie = parseCookie(ctx.req.headers.cookie ?? "")[COOKIE_NAME] ?? ""; const publication = await getScheduledPublicationByTaskUid(input.taskUid); if (!publication || publication.status !== "scheduled") throw new Error("변경할 수 없는 예약 작업입니다."); const when = new Date(input.publishAt); if (when.getTime() <= Date.now() + 60_000) throw new Error("예약 시간은 현재보다 1분 이후여야 합니다."); await deleteHeartbeatJob(input.taskUid, cookie); const job = await createHeartbeatJob({ name: `scene-publish-${publication.sceneId}-${Date.now()}`, cron: `0 ${when.getUTCMinutes()} ${when.getUTCHours()} ${when.getUTCDate()} ${when.getUTCMonth() + 1} *`, path: "/api/scheduled/publishScene", payload: {}, description: `장면 ${publication.sceneId} 예약 게시 변경` }, cookie); await updateScheduledPublicationStatus(input.taskUid, "cancelled"); await createScheduledPublication({ taskUid: job.taskUid, sceneId: publication.sceneId, productIds: publication.productIds, publishAt: when, timezone: input.timezone, status: "scheduled", createdBy: publication.createdBy }); await createAuditLog({ actorId: ctx.user?.openId ?? "firebase-admin", actorEmail: ctx.user?.email ?? null, action: "publication.reschedule", entityType: "scene", entityId: publication.sceneId, beforeJson: publication, afterJson: { taskUid: job.taskUid, publishAt: input.publishAt } }); return { taskUid: job.taskUid }; }),
    retryScheduledPublication: firebaseAdminProcedure.input(z.object({ taskUid: z.string().max(65) })).mutation(async ({ input, ctx }) => { const cookie = parseCookie(ctx.req.headers.cookie ?? "")[COOKIE_NAME] ?? ""; const publication = await getScheduledPublicationByTaskUid(input.taskUid); if (!publication || publication.status !== "failed") throw new Error("재시도할 수 없는 작업입니다."); const job = await createHeartbeatJob({ name: `scene-publish-retry-${publication.sceneId}-${Date.now()}`, cron: `0 ${new Date().getUTCMinutes()} ${new Date().getUTCHours()} ${new Date().getUTCDate()} ${new Date().getUTCMonth() + 1} *`, path: "/api/scheduled/publishScene", payload: {}, description: `장면 ${publication.sceneId} 예약 게시 재시도` }, cookie); await updateScheduledPublicationStatus(input.taskUid, "cancelled"); await createScheduledPublication({ taskUid: job.taskUid, sceneId: publication.sceneId, productIds: publication.productIds, publishAt: new Date(Date.now() + 60_000), timezone: publication.timezone, status: "scheduled", createdBy: publication.createdBy }); await createAuditLog({ actorId: ctx.user?.openId ?? "firebase-admin", actorEmail: ctx.user?.email ?? null, action: "publication.retry", entityType: "scene", entityId: publication.sceneId, afterJson: { taskUid: job.taskUid } }); return { taskUid: job.taskUid }; }),
    tagUsage: firebaseAdminProcedure.query(() => getCatalogTagUsage()),
    publicationVersions: firebaseAdminProcedure.input(z.object({ sceneId: z.string().max(64).optional() }).optional()).query(({ input }) => listPublicationVersions(input?.sceneId)),
    requestReview: firebaseAdminProcedure.input(z.object({ versionId: z.string().min(1) })).mutation(async ({ input, ctx }) => { await updatePublicationVersionStatus(input.versionId, "pending_review"); await createAuditLog({ actorId: ctx.user?.openId ?? "firebase-admin", actorEmail: ctx.user?.email ?? null, action: "publication.review_request", entityType: "publication_version", entityId: String(input.versionId) }); return { success: true }; }),
    approveVersion: firebaseAdminProcedure.input(z.object({ versionId: z.string().min(1) })).mutation(async ({ input, ctx }) => { await updatePublicationVersionStatus(input.versionId, "approved", ctx.user?.openId ?? "firebase-admin"); await createAuditLog({ actorId: ctx.user?.openId ?? "firebase-admin", actorEmail: ctx.user?.email ?? null, action: "publication.approve", entityType: "publication_version", entityId: String(input.versionId) }); return { success: true }; }),
    rollbackVersion: firebaseAdminProcedure.input(z.object({ versionId: z.string().min(1) })).mutation(async ({ input, ctx }) => { await updatePublicationVersionStatus(input.versionId, "rolled_back", ctx.user?.openId ?? "firebase-admin"); await createAuditLog({ actorId: ctx.user?.openId ?? "firebase-admin", actorEmail: ctx.user?.email ?? null, action: "publication.rollback", entityType: "publication_version", entityId: String(input.versionId) }); return { success: true }; }),
    notifications: firebaseAdminProcedure.query(({ ctx }) => listOperatorNotifications(ctx.user?.openId ?? "firebase-admin")),
    operationNotes: firebaseAdminProcedure.input(z.object({ entityType: z.string().max(64), entityId: z.string().max(128) })).query(({ input }) => listOperationNotes(input.entityType, input.entityId)),
    addOperationNote: firebaseAdminProcedure.input(z.object({ entityType: z.string().max(64), entityId: z.string().max(128), body: z.string().min(1).max(2000) })).mutation(async ({ input, ctx }) => { const authorId = ctx.user?.openId ?? "firebase-admin"; await createOperationNote({ ...input, authorId }); await createAuditLog({ actorId: authorId, actorEmail: ctx.user?.email ?? null, action: "operation_note.create", entityType: input.entityType, entityId: input.entityId, afterJson: { bodyLength: input.body.length } }); return { success: true }; }),
    schedulePublication: firebaseAdminProcedure.input(z.object({ sceneId: z.string().max(64), productIds: z.array(z.string().max(96)).min(1), publishAt: z.string().datetime(), timezone: z.string().max(64).default("Asia/Seoul") })).mutation(async ({ input, ctx }) => { const cookie = parseCookie(ctx.req.headers.cookie ?? "")[COOKIE_NAME] ?? ""; const when = new Date(input.publishAt); if (when.getTime() <= Date.now() + 60_000) throw new Error("예약 시간은 현재보다 1분 이후여야 합니다."); const job = await createHeartbeatJob({ name: `scene-publish-${input.sceneId}-${Date.now()}`, cron: `0 ${when.getUTCMinutes()} ${when.getUTCHours()} ${when.getUTCDate()} ${when.getUTCMonth() + 1} *`, path: "/api/scheduled/publishScene", payload: {}, description: `장면 ${input.sceneId} 예약 게시` }, cookie); const createdBy = ctx.user?.openId ?? "firebase-admin"; await createScheduledPublication({ taskUid: job.taskUid, sceneId: input.sceneId, productIds: input.productIds, publishAt: when, timezone: input.timezone, status: "scheduled", createdBy }); await createAuditLog({ actorId: createdBy, actorEmail: ctx.user?.email ?? null, action: "publication.schedule", entityType: "scene", entityId: input.sceneId, afterJson: { taskUid: job.taskUid, publishAt: input.publishAt, productIds: input.productIds } }); return { taskUid: job.taskUid, nextExecutionAt: job.nextExecutionAt ?? null }; }),
    tags: firebaseAdminProcedure.query(() => listCatalogTags()),
    createTag: firebaseAdminProcedure.input(z.object({ slug: z.string().min(1).max(96), label: z.string().min(1).max(96) })).mutation(async ({ input, ctx }) => { const actorId = ctx.user?.openId ?? "firebase-admin"; const tag = await createCatalogTag({ ...input, createdBy: actorId, active: 1 }); await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "tag.create", entityType: "tag", entityId: input.slug, afterJson: input }); return tag; }),
    updateTag: firebaseAdminProcedure.input(z.object({ id: z.string().min(1), label: z.string().min(1).max(96).optional(), active: z.number().int().min(0).max(1).optional() })).mutation(async ({ input, ctx }) => { const actorId = ctx.user?.openId ?? "firebase-admin"; const { id, ...patch } = input; await updateCatalogTag(id, patch); await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "tag.update", entityType: "tag", entityId: String(id), afterJson: patch }); return { success: true }; }),
  }),
  adminAssets: router({
    list: firebaseAdminProcedure.input(z.object({ entityId: z.string().max(96).optional() }).optional()).query(({ input }) => listMediaAssets(input?.entityId)),
    upload: firebaseAdminProcedure.input(z.object({
      assetType: z.enum(["product", "scene"]),
      entityId: z.string().min(1).max(96).regex(/^[A-Za-z0-9._-]+$/, "entityId에는 영문, 숫자, ., _, - 만 사용할 수 있습니다."),
      fileName: z.string().min(1).max(255).regex(/^[A-Za-z0-9._-]+$/, "파일명에는 영문, 숫자, ., _, - 만 사용할 수 있습니다."),
      mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
      byteSize: z.number().int().positive().max(8_000_000),
      base64: z.string().min(1),
      removeBackground: z.boolean().default(false)
    })).mutation(async ({ input, ctx }) => {
      const data = Buffer.from(input.base64, "base64");
      if (data.byteLength !== input.byteSize) throw new Error("업로드 파일 크기 검증에 실패했습니다.");
      const upload = await storagePut(`admin-assets/${input.assetType}/${input.entityId}/${input.fileName}`, data, input.mimeType);
      const createdBy = ctx.user?.openId ?? "firebase-admin";
      const asset = await createMediaAsset({ assetType: input.assetType, entityId: input.entityId, fileName: input.fileName, mimeType: input.mimeType, byteSize: input.byteSize, fileKey: upload.key, url: upload.url, createdBy });
      await createAuditLog({ actorId: createdBy, actorEmail: ctx.user?.email ?? null, action: "asset.upload", entityType: input.assetType, entityId: input.entityId, afterJson: { fileName: input.fileName, byteSize: input.byteSize, removeBackground: input.removeBackground } });
      if (!input.removeBackground || input.assetType !== "product") return { original: { ...asset, url: upload.url }, processed: null };
      try {
        const sourceUrl = await storageGetSignedUrl(upload.key);
        const generated = await generateImage({ prompt: "Remove the entire background from this product photo. Preserve the product exactly, create a clean transparent PNG cutout, no shadows or extra objects.", originalImages: [{ url: sourceUrl, mimeType: input.mimeType }] });
        if (!generated.url) throw new Error("AI 결과 URL이 없습니다.");
        const generatedResponse = await fetch(generated.url);
        if (!generatedResponse.ok) throw new Error("AI 결과 이미지를 가져오지 못했습니다.");
        const generatedBytes = Buffer.from(await generatedResponse.arrayBuffer());
        const processedUpload = await storagePut(`admin-assets/processed/${input.entityId}/${input.fileName.replace(/\.[^.]+$/, "")}.png`, generatedBytes, "image/png");
        const processed = await createMediaAsset({ assetType: "product", entityId: input.entityId, fileName: `${input.fileName.replace(/\.[^.]+$/, "")}-no-bg.png`, mimeType: "image/png", byteSize: generatedBytes.byteLength, fileKey: processedUpload.key, url: processedUpload.url, createdBy });
        return { original: { ...asset, url: upload.url }, processed: { ...processed, url: processedUpload.url } };
      } catch {
        return { original: { ...asset, url: upload.url }, processed: null, processingError: "AI 배경 제거에 실패해 원본만 저장했습니다." };
      }
    }),
  }),
  sharePlan: router({
    create: publicProcedure.input(z.object({
      productIds: z.array(z.string().min(1)).min(1).max(12),
      term: z.string().min(1).max(16),
      budget: z.string().min(1).max(24),
      monthlyTotal: z.number().int().nonnegative(),
      brandMessage: z.string().min(1).max(160),
      expiresInDays: z.number().int().min(1).max(30).default(7),
    })).mutation(async ({ input }) => {
      const expiresAt = new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000);
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const token = nanoid(10);
        try {
          await createSharedRentalPlan({ ...input, token, expiresAt });
          return { token, expiresAt };
        } catch (error) {
          if (attempt === 2) throw error;
        }
      }
      throw new Error("공유 링크를 만들지 못했습니다.");
    }),
    resolve: publicProcedure.input(z.object({ token: z.string().min(6).max(16) })).query(async ({ input }) => {
      const plan = await getActiveSharedRentalPlan(input.token);
      if (!plan) return null;
      return {
        token: plan.token,
        productIds: plan.productIds,
        term: plan.term,
        budget: plan.budget,
        monthlyTotal: plan.monthlyTotal,
        brandMessage: plan.brandMessage,
        expiresAt: plan.expiresAt,
      };
    }),
  }),
  admin: router({
    me: firebaseAuthedProcedure.query(async ({ ctx }) => {
      return {
        openId: ctx.user?.openId ?? "",
        email: ctx.user?.email ?? null,
        role: ctx.user?.role ?? "pending",
        name: ctx.user?.name ?? null,
      };
    }),
    listUsers: superAdminProcedure.query(async () => {
      return listUsers();
    }),
    setUserRole: superAdminProcedure
      .input(
        z.object({
          openId: z.string().min(1),
          role: z.enum(["agent", "manager", "rejected", "pending"]),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const existing = await getUserByOpenId(input.openId);
        if (!existing) {
          throw new Error("존재하지 않는 사용자입니다.");
        }
        if (existing.role === "super_admin") {
          throw new Error("최고 관리자의 권한은 변경할 수 없습니다.");
        }
        await updateUserRole(input.openId, input.role);
        const actorId = ctx.user?.openId ?? "firebase-admin";
        await createAuditLog({
          actorId,
          actorEmail: ctx.user?.email ?? null,
          action: "user.role_change",
          entityType: "user",
          entityId: input.openId,
          beforeJson: { role: existing.role },
          afterJson: { role: input.role },
        });
        return { success: true };
      }),
  }),
  systemConfigs: router({
    public: publicProcedure.query(async () => {
      return listPublicSystemConfigs();
    }),
    list: firebaseAdminProcedure.query(async ({ ctx }) => {
      const allConfigs = await listAllSystemConfigs();
      const isSuperAdmin = ctx.user?.role === "super_admin" || ctx.user?.openId === ENV.ownerOpenId;
      return allConfigs.map((cfg) => {
        if (cfg.isSecret === 1 && !isSuperAdmin) {
          return { ...cfg, valueJson: { masked: true, message: "최고 관리자만 열람할 수 있습니다." } };
        }
        return cfg;
      });
    }),
    save: firebaseAdminProcedure.input(z.object({
      key: z.string().min(1).max(64),
      valueJson: z.unknown(),
      isSecret: z.number().int().default(0),
    })).mutation(async ({ input, ctx }) => {
      const isSuperAdmin = ctx.user?.role === "super_admin" || ctx.user?.openId === ENV.ownerOpenId;
      const isSecretConfig = input.isSecret === 1 || input.key.includes("api") || input.key.includes("sms") || input.key.includes("kakao");
      if (isSecretConfig && !isSuperAdmin) {
        throw new Error("[보안 차단] API 키 및 외부 서비스 연동 설정은 최고 관리자만 수정할 수 있습니다.");
      }
      const actorId = ctx.user?.openId ?? "firebase-admin";
      await setSystemConfig({
        key: input.key,
        valueJson: input.valueJson,
        isSecret: input.isSecret,
        updatedBy: actorId,
      });
      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: "system_config.save",
        entityType: "system_configuration",
        entityId: input.key,
        afterJson: { isSecret: input.isSecret, key: input.key },
      });
      return { success: true };
    }),
  }),
  partnerAdmin: router({
    leads: firebaseAdminProcedure.query(() => listOperationsLeads()),
    staffUsers: firebaseAdminProcedure.query(() => listStaffUsers()),
    leadDetail: firebaseAdminProcedure
      .input(z.object({ id: z.string().min(1) }))
      .query(({ input }) => getOperationsLead(input.id)),
    updateLead: firebaseAdminProcedure
      .input(leadUpdateSchema)
      .mutation(({ input, ctx }) => updateOperationsLead(input, ctx.user?.openId ?? ctx.user?.id ?? "admin")),
    addLeadNote: firebaseAdminProcedure
      .input(z.object({ consultationId: z.string().min(1), body: z.string().min(1) }))
      .mutation(({ input, ctx }) => addOperationsNote(input.consultationId, ctx.user?.openId ?? ctx.user?.id ?? "admin", input.body)),
    createSurvey: firebaseAdminProcedure
      .input(z.object({ consultationId: z.string().min(1) }))
      .mutation(({ input }) => createLeadSurvey(input.consultationId)),
    approvePartner: superAdminProcedure
      .input(z.object({ consultationId: z.string().min(1) }))
      .mutation(async ({ input, ctx }) => {
        const result = await approveConsultationAsPartner(input.consultationId);
        const actorId = ctx.user?.openId ?? "firebase-admin";
        await createAuditLog({
          actorId,
          actorEmail: ctx.user?.email ?? null,
          action: "partner.approve",
          entityType: "consultation",
          entityId: input.consultationId,
          afterJson: { approved: true },
        });
        return result;
      }),
    rejectPartner: superAdminProcedure
      .input(z.object({ consultationId: z.string().min(1) }))
      .mutation(async ({ input, ctx }) => {
        await rejectConsultationAsPartner(input.consultationId);
        const actorId = ctx.user?.openId ?? "firebase-admin";
        await createAuditLog({
          actorId,
          actorEmail: ctx.user?.email ?? null,
          action: "partner.reject",
          entityType: "consultation",
          entityId: input.consultationId,
          afterJson: { rejected: true },
        });
        return { success: true };
      }),
    referralCodes: firebaseAdminProcedure.query(() => listReferralCodes()),
    createReferralCode: superAdminProcedure
      .input(referralCodeInputSchema)
      .mutation(({ input }) => createReferralCode(input)),
    setReferralCodeEnabled: superAdminProcedure
      .input(z.object({ id: z.string().min(1), enabled: z.boolean() }))
      .mutation(async ({ input, ctx }) => {
        const result = await setReferralCodeEnabled(input.id, input.enabled);
        const actorId = ctx.user?.openId ?? "firebase-admin";
        await createAuditLog({
          actorId,
          actorEmail: ctx.user?.email ?? null,
          action: "referral_code.set_enabled",
          entityType: "referral_code",
          entityId: input.id,
          afterJson: { enabled: input.enabled },
        });
        return result;
      }),
    referralPerformance: firebaseAdminProcedure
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
    content: firebaseAdminProcedure
      .input(
        z.object({
          type: contentTypeSchema.optional(),
          locale: z.string().min(2).max(8).default("ko"),
        })
      )
      .query(({ input }) => listContent(input.type, input.locale)),
    upsertContent: firebaseAdminProcedure
      .input(contentInputSchema)
      .mutation(({ input }) => upsertContent(input)),
    campaigns: firebaseAdminProcedure.query(() => listCampaigns()),
    getCampaign: publicProcedure
      .input(z.object({ slug: z.string().min(1) }))
      .query(({ input }) => getCampaign(input.slug)),
    upsertCampaign: firebaseAdminProcedure
      .input(campaignInputSchema)
      .mutation(({ input }) => upsertCampaign(input)),
    heroSlides: firebaseAdminProcedure.query(() => listHeroSlides()),
    upsertHeroSlide: firebaseAdminProcedure
      .input(
        z.object({
          id: z.string().optional(),
          imageUrl: z.string().min(1),
          alt: z.string().default(""),
          eyebrow: z.string().default(""),
          headline: z.string().min(1),
          order: z.number().int().default(0),
          enabled: z.boolean().default(true),
        })
      )
      .mutation(({ input }) => upsertHeroSlide(input)),
    deleteHeroSlide: firebaseAdminProcedure
      .input(z.object({ id: z.string().min(1) }))
      .mutation(({ input }) => deleteHeroSlide(input.id)),
    careerCards: firebaseAdminProcedure.query(() => listCareerCards()),
    upsertCareerCard: firebaseAdminProcedure
      .input(
        z.object({
          id: z.string().optional(),
          imageUrl: z.string().default(""),
          alt: z.string().default(""),
          pretext: z.string().default(""),
          title: z.string().min(1),
          story: z.string().default(""),
          tag: z.string().default(""),
          order: z.number().int().default(0),
          enabled: z.boolean().default(true),
        })
      )
      .mutation(({ input }) => upsertCareerCard(input)),
    deleteCareerCard: firebaseAdminProcedure
      .input(z.object({ id: z.string().min(1) }))
      .mutation(({ input }) => deleteCareerCard(input.id)),
    uploadImage: firebaseAdminProcedure
      .input(
        z.object({
          folder: z.enum(["hero-slides", "career-cards"]),
          fileName: z.string().min(1),
          mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"]).default("image/jpeg"),
          base64: z.string().min(1),
        })
      )
      .mutation(async ({ input }) => {
        const data = Buffer.from(input.base64, "base64");
        if (data.length > 5 * 1024 * 1024) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "이미지 크기는 5MB를 초과할 수 없습니다.",
          });
        }
        const upload = await storagePut(`partners-assets/${input.folder}/${input.fileName}`, data, input.mimeType);
        return upload;
      }),
  }),
});

export type AppRouter = typeof appRouter;
