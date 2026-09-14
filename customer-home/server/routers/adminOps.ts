import { parse as parseCookie } from "cookie";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { COOKIE_NAME } from "../../shared/const.js";
import { runDuePublications } from "../_core/scheduledTick.js";
import { developerProcedure, firebaseAdminProcedure, firebaseAgentProcedure, presidentProcedure, publicProcedure, router } from "../_core/trpc.js";
import { consultationDoc, activitiesOf } from "../db/collections.js";
import { canAccessLead } from "../../shared/leadAccess.js";
import { assertLeadAccessById, leadAssigneeOf } from "../leadAccessHelpers.js";
import {
  addScheduledPublicationRun, createAuditLog, createBusinessAccount, createCatalogTag, createConsultationActivity,
  createConsultationQualityReview, createConsultationQuote, createContractHandoff, createCustomerNotificationJob,
  createInstallationAssessment, createIntegrationSyncJob, createOperationNote, createOperationalIncident,
  createOrganizationUnit, createPrivacyRequest, createProductCompatibilityRule, createPromotionRule,
  createPublicationVersion, createRecoveryDrill, createScheduledPublication, getCatalogTagUsage,
  getConsultationRequestByPortalToken, getConversionFunnelStats, getPublishedSceneProductOrders,
  getScheduledPublicationByTaskUid, listBusinessAccounts, listCatalogTags,
  listConsultationActivities, listConsultationQualityReviews, listConsultationQuotes, listConsultationRequests,
  listContractHandoffs, listConversionExperiments, listCustomerNotificationJobs, listInstallationAssessments,
  listIntegrationSyncJobs, listOperationNotes, listOperationalIncidents, listOperatorNotifications,
  markOperatorNotificationRead,
  listOrganizationUnits, listPrivacyRequests, listProductCompatibilityRules, listPromotionRules,
  listPublicationVersions, listRecoveryDrills, listScheduledPublicationRuns, listScheduledPublications,
  updateCatalogTag, updateConsultationQuote, updateConsultationRequest, updateContractHandoff,
  updateConversionExperiment, updateCustomerNotificationJob, updateInstallationAssessment, updateIntegrationSyncJob,
  updateOperationalIncident, updateOrganizationUnit, deleteOrganizationUnit, updatePrivacyRequest, updateProductCompatibilityRule, updatePromotionRule,
  updatePublicationVersionStatus, updateRecoveryDrill, updateScheduledPublicationStatus, upsertSceneProductOrders,
  createConversionExperiment, validateReferralCode
} from "../db.js";
import { isValidParent, toBranch } from "../../shared/branchTypes.js";
import { assertRateLimit } from "../rateLimit.js";
import { createManualConsultation } from "../procedures/manualConsultation.js";

export const adminOpsRouter = router({
  createManualConsultation,
  consultationRequests: firebaseAgentProcedure
    .input(z.object({ stage: z.enum(["new", "qualified", "consulting", "quote_sent", "installation_review", "won", "lost", "on_hold"]).optional(), assigneeId: z.string().max(128).optional(), overdueOnly: z.boolean().optional(), branchId: z.string().max(64).optional() }).optional())
    .query(async ({ input, ctx }) => {
      const list = await listConsultationRequests(input);
      const actor = ctx.user;
      const actorRole = actor?.role ?? "";
      const actorOpenId = actor?.openId ?? "";
      const actorBranchId = actor?.branchId ?? null;
      const isMaster = actorRole === "president" || actorRole === "super_admin";
      if (isMaster && input?.branchId) return list.filter((r: any) => r.branchId === input.branchId);
      if (isMaster) return list;
      // fail-closed: canAccessLead로 전건 필터링
      return list.filter((r: any) =>
        canAccessLead({
          actorRole,
          actorOpenId,
          actorBranchId,
          leadBranchId: r.branchId ?? null,
          leadAssigneeId: leadAssigneeOf(r),
        }).allowed
      );
    }),
  consultationActivities: firebaseAdminProcedure.input(z.object({ consultationId: z.string().min(1) })).query(async ({ input, ctx }) => { await assertLeadAccessById(input.consultationId, ctx.user); return listConsultationActivities(input.consultationId); }),
  customerNotificationJobs: firebaseAdminProcedure.input(z.object({ consultationId: z.string().min(1).optional() }).optional()).query(({ input }) => listCustomerNotificationJobs(input?.consultationId)),
  unmaskConsultationPhone: firebaseAgentProcedure
    .input(z.object({ consultationId: z.string().min(1), reason: z.string().max(255).default("상담 및 안내 전화 발신") }))
    .mutation(async ({ input, ctx }) => {
      const lead = await assertLeadAccessById(input.consultationId, ctx.user);
      const phone = lead.phone || "연락처 없음";
      const actorId = ctx.user?.openId ?? "firebase-admin";
      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: "consultation.unmask_phone",
        entityType: "consultation",
        entityId: input.consultationId,
        afterJson: { reason: input.reason, unmaskedAt: new Date().toISOString() },
      });
      return { phone };
    }),
  updateConsultationRequest: firebaseAgentProcedure.input(z.object({ id: z.string().min(1), status: z.enum(["new", "contacted", "scheduled", "completed", "cancelled"]).optional(), leadStage: z.enum(["new", "qualified", "consulting", "quote_sent", "installation_review", "won", "lost", "on_hold"]).optional(), priority: z.enum(["low", "normal", "high", "urgent"]).optional(), assigneeId: z.string().max(128).nullable().optional(), assigneeName: z.string().max(160).nullable().optional(), nextActionAt: z.string().datetime().nullable().optional(), slaDueAt: z.string().datetime().nullable().optional(), preferredChannel: z.enum(["kakao", "sms", "email", "phone"]).optional(), operatorNote: z.string().max(4000).nullable().optional() })).mutation(async ({ input, ctx }) => { await assertLeadAccessById(input.id, ctx.user); const { id, nextActionAt, slaDueAt, leadStage, assigneeId, assigneeName, ...patch } = input; const update = { ...patch, ...(leadStage ? { leadStage } : {}), ...(assigneeId !== undefined ? { assigneeId } : {}), ...(assigneeName !== undefined ? { assigneeName } : {}), ...(nextActionAt !== undefined ? { nextActionAt: nextActionAt ? new Date(nextActionAt) : null } : {}), ...(slaDueAt !== undefined ? { slaDueAt: slaDueAt ? new Date(slaDueAt) : null } : {}) }; await updateConsultationRequest(id, update); const actorId = ctx.user?.openId ?? "firebase-admin"; if (leadStage) await createConsultationActivity({ consultationId: id, type: "stage_changed", channel: "internal", actorId, body: `리드 단계를 ${leadStage}(으)로 변경했습니다.`, metadataJson: { leadStage } }); if (assigneeId !== undefined) await createConsultationActivity({ consultationId: id, type: "assigned", channel: "internal", actorId, body: assigneeName ? `${assigneeName}에게 담당 배정했습니다.` : "담당 배정을 변경했습니다.", metadataJson: { assigneeId, assigneeName } }); await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "consultation.update", entityType: "consultation_request", entityId: String(id), afterJson: update }); return { success: true }; }),
  addConsultationActivity: firebaseAdminProcedure.input(z.object({ consultationId: z.string().min(1), type: z.enum(["contact_attempt", "note", "quote", "reminder", "installation_review", "contract_ready"]), channel: z.enum(["internal", "kakao", "sms", "email", "phone"]).default("internal"), body: z.string().min(1).max(4000), dueAt: z.string().datetime().optional() })).mutation(async ({ input, ctx }) => { await assertLeadAccessById(input.consultationId, ctx.user); const actorId = ctx.user?.openId ?? "firebase-admin"; await createConsultationActivity({ ...input, actorId, dueAt: input.dueAt ? new Date(input.dueAt) : null }); return { success: true }; }),
  createCustomerNotification: firebaseAdminProcedure.input(z.object({ consultationId: z.string().min(1), channel: z.enum(["kakao", "sms", "email"]), templateKey: z.string().min(1).max(96), payloadJson: z.record(z.string(), z.unknown()), scheduledAt: z.string().datetime().optional() })).mutation(async ({ input, ctx }) => { await assertLeadAccessById(input.consultationId, ctx.user); const actorId = ctx.user?.openId ?? "firebase-admin"; const id = await createCustomerNotificationJob({ ...input, payloadJson: input.payloadJson, scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null, status: input.scheduledAt ? "scheduled" : "draft", createdBy: actorId }); await createConsultationActivity({ consultationId: input.consultationId, type: "reminder", channel: input.channel, actorId, body: `${input.channel} 알림을 준비했습니다.`, metadataJson: { jobId: id, templateKey: input.templateKey } }); return { id, status: input.scheduledAt ? "scheduled" : "draft" }; }),
  updateCustomerNotification: firebaseAdminProcedure.input(z.object({ id: z.string().min(1), status: z.enum(["draft", "scheduled", "queued", "sent", "failed", "cancelled"]), failureReason: z.string().max(2000).nullable().optional() })).mutation(async ({ input }) => { await updateCustomerNotificationJob(input.id, { status: input.status, failureReason: input.failureReason ?? null, ...(input.status === "sent" ? { sentAt: new Date() } : {}) }); return { success: true }; }),
  installationAssessments: firebaseAdminProcedure.input(z.object({ consultationId: z.string().min(1).optional() }).optional()).query(async ({ input, ctx }) => { if (input?.consultationId) await assertLeadAccessById(input.consultationId, ctx.user); return listInstallationAssessments(input?.consultationId); }),
  createInstallationAssessment: firebaseAdminProcedure.input(z.object({ consultationId: z.string().min(1), regionCode: z.string().max(32).optional(), serviceable: z.boolean().default(false), firstAvailableAt: z.string().datetime().optional(), checklistJson: z.record(z.string(), z.unknown()) })).mutation(async ({ input, ctx }) => { await assertLeadAccessById(input.consultationId, ctx.user); const actorId = ctx.user?.openId ?? "firebase-admin"; const id = await createInstallationAssessment({ consultationId: input.consultationId, regionCode: input.regionCode ?? null, serviceable: input.serviceable ? 1 : 0, firstAvailableAt: input.firstAvailableAt ? new Date(input.firstAvailableAt) : null, status: "pending", checklistJson: input.checklistJson, reviewedBy: null, reviewedAt: null }); await updateConsultationRequest(input.consultationId, { leadStage: "installation_review", contractReadiness: "consultation" }); await createConsultationActivity({ consultationId: input.consultationId, type: "installation_review", channel: "internal", actorId, body: "설치 사전 진단을 시작했습니다.", metadataJson: input.checklistJson }); return { id }; }),
  updateInstallationAssessment: firebaseAdminProcedure.input(z.object({ id: z.string().min(1), status: z.enum(["pending", "reviewing", "approved", "needs_visit", "not_serviceable"]), serviceable: z.boolean().optional(), firstAvailableAt: z.string().datetime().nullable().optional(), checklistJson: z.record(z.string(), z.unknown()).optional() })).mutation(async ({ input, ctx }) => { const { id, serviceable, firstAvailableAt, ...rest } = input; await updateInstallationAssessment(id, { ...rest, ...(serviceable !== undefined ? { serviceable: serviceable ? 1 : 0 } : {}), ...(firstAvailableAt !== undefined ? { firstAvailableAt: firstAvailableAt ? new Date(firstAvailableAt) : null } : {}), reviewedBy: ctx.user?.openId ?? "firebase-admin", reviewedAt: new Date() }); return { success: true }; }),
  consultationQuotes: firebaseAdminProcedure.input(z.object({ consultationId: z.string().min(1).optional() }).optional()).query(async ({ input, ctx }) => { if (input?.consultationId) await assertLeadAccessById(input.consultationId, ctx.user); return listConsultationQuotes(input?.consultationId); }),
  createConsultationQuote: firebaseAdminProcedure.input(z.object({ consultationId: z.string().min(1), monthlyTotal: z.number().int().nonnegative(), quoteJson: z.record(z.string(), z.unknown()), expiresAt: z.string().datetime().optional() })).mutation(async ({ input, ctx }) => { await assertLeadAccessById(input.consultationId, ctx.user); const actorId = ctx.user?.openId ?? "firebase-admin"; const id = await createConsultationQuote({ consultationId: input.consultationId, versionNo: Math.floor(Date.now() / 1000), status: "draft", quoteJson: input.quoteJson, monthlyTotal: input.monthlyTotal, expiresAt: input.expiresAt ? new Date(input.expiresAt) : null, createdBy: actorId }); await updateConsultationRequest(input.consultationId, { leadStage: "quote_sent", contractReadiness: "quote_ready" }); await createConsultationActivity({ consultationId: input.consultationId, type: "quote", channel: "internal", actorId, body: "상담 견적 초안을 생성했습니다.", metadataJson: { quoteId: id, monthlyTotal: input.monthlyTotal } }); return { id }; }),
  updateConsultationQuote: firebaseAdminProcedure.input(z.object({ id: z.string().min(1), status: z.enum(["draft", "sent", "accepted", "expired", "superseded"]) })).mutation(async ({ input }) => { await updateConsultationQuote(input.id, { status: input.status, ...(input.status === "sent" ? { sentAt: new Date() } : {}) }); return { success: true }; }),
  privacyRequests: firebaseAdminProcedure.query(() => listPrivacyRequests()),
  createPrivacyRequest: publicProcedure.input(z.object({ consultationId: z.string().min(1).optional(), portalToken: z.string().min(24).max(48).optional(), requestType: z.enum(["access", "delete", "anonymize", "marketing_opt_out"]), requesterEmail: z.string().email().max(320).optional(), requesterPhone: z.string().min(7).max(40).optional() })).mutation(async ({ input, ctx }) => { const ip = (ctx.req.ip || "unknown").split(",")[0].trim(); await assertRateLimit(`privacy-request:${ip}`, { maxRequests: 5, windowMs: 15 * 60 * 1000 }); if (!input.requesterEmail && !input.requesterPhone) throw new Error("이메일 또는 전화번호를 입력해 주세요."); let targetConsultationId: string | null = input.consultationId ?? null; if (input.portalToken) { const req = await getConsultationRequestByPortalToken(input.portalToken); if (req) targetConsultationId = req.id; } const id = await createPrivacyRequest({ consultationId: targetConsultationId, requestType: input.requestType, requesterEmail: input.requesterEmail?.toLowerCase() ?? null, requesterPhone: input.requesterPhone ?? null, dueAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) }); return { id }; }),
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
  qualityReviews: firebaseAdminProcedure.input(z.object({ consultationId: z.string().min(1).optional() }).optional()).query(async ({ input, ctx }) => { if (input?.consultationId) await assertLeadAccessById(input.consultationId, ctx.user); return listConsultationQualityReviews(input?.consultationId); }),
  createQualityReview: firebaseAdminProcedure.input(z.object({ consultationId: z.string().min(1), score: z.number().int().min(1).max(5), checklistJson: z.record(z.string(), z.unknown()), coachingNote: z.string().max(2000).optional() })).mutation(async ({ input, ctx }) => { await assertLeadAccessById(input.consultationId, ctx.user); const id = await createConsultationQualityReview({ ...input, reviewerId: ctx.user?.openId ?? "firebase-admin", coachingNote: input.coachingNote ?? null }); return { id }; }),
  organizationUnits: firebaseAdminProcedure.query(() => listOrganizationUnits()),
  createOrganizationUnit: firebaseAdminProcedure.input(z.object({ name: z.string().min(1).max(160), unitType: z.enum(["headquarters", "branch", "partner", "dealer"]), code: z.string().min(2).max(48), parentId: z.string().nullable().optional() })).mutation(async ({ input }) => ({ id: await createOrganizationUnit({ ...input, parentId: input.parentId ?? null, active: 1 }) })),
  updateOrganizationUnit: presidentProcedure.input(z.object({ id: z.string().min(1), name: z.string().trim().min(1).max(160).optional(), code: z.string().trim().min(2).max(24).optional(), parentId: z.string().nullable().optional(), active: z.union([z.boolean(), z.number().int().min(0).max(1)]).optional() })).mutation(async ({ input, ctx }) => {
    if (input.parentId !== undefined && input.parentId !== null) {
      const allUnits = await listOrganizationUnits();
      const branches = allUnits.map((u) => toBranch(u));
      if (!isValidParent(branches, input.id, input.parentId)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "상위 조직을 순환 참조할 수 없습니다." });
      }
    }
    const { firestore } = await import("../_core/firestore.js");
    const existingSnap = await firestore.collection("organizationUnits").doc(input.id).get();
    const prevCode = existingSnap.exists ? (existingSnap.data()?.code as string | undefined) : undefined;
    const patch: { name?: string; parentId?: string | null; active?: number; code?: string } = {};
    if (input.name !== undefined) patch.name = input.name;
    if (input.parentId !== undefined) patch.parentId = input.parentId;
    if (input.code !== undefined) patch.code = input.code;
    if (input.active !== undefined) patch.active = typeof input.active === "boolean" ? (input.active ? 1 : 0) : input.active;
    try {
      await updateOrganizationUnit(input.id, patch);
    } catch (err: any) {
      if (err?.message === "이미 사용 중인 고유 코드입니다.") {
        throw new TRPCError({ code: "BAD_REQUEST", message: err.message });
      }
      throw err;
    }
    const actorId = ctx.user?.openId ?? "firebase-admin";
    await createAuditLog({
      actorId,
      actorEmail: ctx.user?.email ?? null,
      action: "organization.update",
      entityType: "organization_unit",
      entityId: input.id,
      afterJson: {
        ...patch,
        beforeCode: prevCode ?? null,
        afterCode: patch.code ?? prevCode ?? null,
      },
    });
    return { success: true };
  }),
  deleteOrganizationUnit: firebaseAdminProcedure.input(z.object({ id: z.string().min(1) })).mutation(async ({ input, ctx }) => {
    await deleteOrganizationUnit(input.id);
    await createAuditLog({
      actorId: ctx.user?.openId ?? "firebase-admin",
      actorEmail: ctx.user?.email ?? null,
      action: "organization.delete",
      entityType: "organization_unit",
      entityId: input.id,
    });
    return { success: true };
  }),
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
  runDuePublications: firebaseAdminProcedure.mutation(async () => runDuePublications()),
  scheduledPublications: firebaseAdminProcedure.query(({ ctx }) => listScheduledPublications(ctx.user?.openId)),
  scheduledRuns: firebaseAdminProcedure.input(z.object({ taskUid: z.string().optional() }).optional()).query(({ input }) => listScheduledPublicationRuns(input?.taskUid)),
  cancelScheduledPublication: firebaseAdminProcedure.input(z.object({ taskUid: z.string().max(65) })).mutation(async ({ input, ctx }) => { const publication = await getScheduledPublicationByTaskUid(input.taskUid); if (!publication || publication.status !== "scheduled") throw new Error("취소할 수 없는 예약 작업입니다."); await updateScheduledPublicationStatus(input.taskUid, "cancelled"); await createAuditLog({ actorId: ctx.user?.openId ?? "firebase-admin", actorEmail: ctx.user?.email ?? null, action: "publication.cancel", entityType: "scene", entityId: publication.sceneId, beforeJson: publication, afterJson: { status: "cancelled" } }); return { success: true }; }),
  reschedulePublication: firebaseAdminProcedure.input(z.object({ taskUid: z.string().max(65), publishAt: z.string().datetime(), timezone: z.string().max(64).default("Asia/Seoul") })).mutation(async ({ input, ctx }) => { const publication = await getScheduledPublicationByTaskUid(input.taskUid); if (!publication || publication.status !== "scheduled") throw new Error("변경할 수 없는 예약 작업입니다."); const when = new Date(input.publishAt); if (when.getTime() <= Date.now() + 60_000) throw new Error("예약 시간은 현재보다 1분 이후여야 합니다."); const newTaskUid = `task-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; await updateScheduledPublicationStatus(input.taskUid, "cancelled"); await createScheduledPublication({ taskUid: newTaskUid, sceneId: publication.sceneId, productIds: publication.productIds, publishAt: when, timezone: input.timezone, status: "scheduled", createdBy: publication.createdBy }); await createAuditLog({ actorId: ctx.user?.openId ?? "firebase-admin", actorEmail: ctx.user?.email ?? null, action: "publication.reschedule", entityType: "scene", entityId: publication.sceneId, beforeJson: publication, afterJson: { taskUid: newTaskUid, publishAt: input.publishAt } }); return { taskUid: newTaskUid }; }),
  retryScheduledPublication: firebaseAdminProcedure.input(z.object({ taskUid: z.string().max(65) })).mutation(async ({ input, ctx }) => { const publication = await getScheduledPublicationByTaskUid(input.taskUid); if (!publication || publication.status !== "failed") throw new Error("재시도할 수 없는 작업입니다."); const newTaskUid = `task-retry-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; await updateScheduledPublicationStatus(input.taskUid, "cancelled"); await createScheduledPublication({ taskUid: newTaskUid, sceneId: publication.sceneId, productIds: publication.productIds, publishAt: new Date(Date.now() + 60_000), timezone: publication.timezone, status: "scheduled", createdBy: publication.createdBy }); await createAuditLog({ actorId: ctx.user?.openId ?? "firebase-admin", actorEmail: ctx.user?.email ?? null, action: "publication.retry", entityType: "scene", entityId: publication.sceneId, afterJson: { taskUid: newTaskUid } }); return { taskUid: newTaskUid }; }),
  tagUsage: firebaseAdminProcedure.query(() => getCatalogTagUsage()),
  publicationVersions: firebaseAdminProcedure.input(z.object({ sceneId: z.string().max(64).optional() }).optional()).query(({ input }) => listPublicationVersions(input?.sceneId)),
  requestReview: firebaseAdminProcedure.input(z.object({ versionId: z.string().min(1) })).mutation(async ({ input, ctx }) => { await updatePublicationVersionStatus(input.versionId, "pending_review"); await createAuditLog({ actorId: ctx.user?.openId ?? "firebase-admin", actorEmail: ctx.user?.email ?? null, action: "publication.review_request", entityType: "publication_version", entityId: String(input.versionId) }); return { success: true }; }),
  approveVersion: firebaseAdminProcedure.input(z.object({ versionId: z.string().min(1) })).mutation(async ({ input, ctx }) => { await updatePublicationVersionStatus(input.versionId, "approved", ctx.user?.openId ?? "firebase-admin"); await createAuditLog({ actorId: ctx.user?.openId ?? "firebase-admin", actorEmail: ctx.user?.email ?? null, action: "publication.approve", entityType: "publication_version", entityId: String(input.versionId) }); return { success: true }; }),
  rollbackVersion: firebaseAdminProcedure.input(z.object({ versionId: z.string().min(1) })).mutation(async ({ input, ctx }) => { await updatePublicationVersionStatus(input.versionId, "rolled_back", ctx.user?.openId ?? "firebase-admin"); await createAuditLog({ actorId: ctx.user?.openId ?? "firebase-admin", actorEmail: ctx.user?.email ?? null, action: "publication.rollback", entityType: "publication_version", entityId: String(input.versionId) }); return { success: true }; }),
  notifications: firebaseAdminProcedure.query(({ ctx }) => listOperatorNotifications(ctx.user?.openId ?? "firebase-admin")),
  readNotification: firebaseAdminProcedure.input(z.object({ id: z.string().min(1) })).mutation(({ input, ctx }) => markOperatorNotificationRead(input.id, ctx.user?.openId ?? "")),
  operationNotes: firebaseAdminProcedure.input(z.object({ entityType: z.string().max(64), entityId: z.string().max(128) })).query(({ input }) => listOperationNotes(input.entityType, input.entityId)),
  addOperationNote: firebaseAdminProcedure.input(z.object({ entityType: z.string().max(64), entityId: z.string().max(128), body: z.string().min(1).max(2000) })).mutation(async ({ input, ctx }) => { const authorId = ctx.user?.openId ?? "firebase-admin"; await createOperationNote({ ...input, authorId }); await createAuditLog({ actorId: authorId, actorEmail: ctx.user?.email ?? null, action: "operation_note.create", entityType: input.entityType, entityId: input.entityId, afterJson: { bodyLength: input.body.length } }); return { success: true }; }),
  acknowledgeOperationNote: firebaseAdminProcedure.input(z.object({ noteId: z.string().min(1) })).mutation(async ({ input, ctx }) => { const actorId = ctx.user?.openId ?? "firebase-admin"; const { firestore } = await import("../_core/firestore.js"); await firestore.collection("operationNotes").doc(input.noteId).set({ acknowledgedBy: actorId, acknowledgedAt: new Date() }, { merge: true }); return { success: true }; }),
  schedulePublication: firebaseAdminProcedure.input(z.object({ sceneId: z.string().max(64), productIds: z.array(z.string().max(96)).min(1), publishAt: z.string().datetime(), timezone: z.string().max(64).default("Asia/Seoul") })).mutation(async ({ input, ctx }) => { const when = new Date(input.publishAt); if (when.getTime() <= Date.now() + 60_000) throw new Error("예약 시간은 현재보다 1분 이후여야 합니다."); const taskUid = `task-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; const createdBy = ctx.user?.openId ?? "firebase-admin"; await createScheduledPublication({ taskUid, sceneId: input.sceneId, productIds: input.productIds, publishAt: when, timezone: input.timezone, status: "scheduled", createdBy }); await createAuditLog({ actorId: createdBy, actorEmail: ctx.user?.email ?? null, action: "publication.schedule", entityType: "scene", entityId: input.sceneId, afterJson: { taskUid, publishAt: input.publishAt, productIds: input.productIds } }); return { taskUid, nextExecutionAt: when.toISOString() }; }),
  tags: firebaseAdminProcedure.query(() => listCatalogTags()),
  createTag: firebaseAdminProcedure.input(z.object({ slug: z.string().min(1).max(96), label: z.string().min(1).max(96) })).mutation(async ({ input, ctx }) => { const actorId = ctx.user?.openId ?? "firebase-admin"; const tag = await createCatalogTag({ ...input, createdBy: actorId, active: 1 }); await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "tag.create", entityType: "tag", entityId: input.slug, afterJson: input }); return tag; }),
  updateTag: firebaseAdminProcedure.input(z.object({ id: z.string().min(1), label: z.string().min(1).max(96).optional(), active: z.number().int().min(0).max(1).optional() })).mutation(async ({ input, ctx }) => { const actorId = ctx.user?.openId ?? "firebase-admin"; const { id, ...patch } = input; await updateCatalogTag(id, patch); await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "tag.update", entityType: "tag", entityId: String(id), afterJson: patch }); return { success: true }; }),
});
