import crypto from "crypto"; import { TRPCError } from "@trpc/server"; import { z } from "zod";
import { detectFileSignature, validateUploadFile } from "../../shared/fileSignature.js";
import { monthKeyKst } from "../../shared/kst.js";
import { searchPartners } from "../procedures/partnerLookup.js";
import { branchScopedProcedure, firebaseAdminProcedure, firebaseAgentProcedure, presidentProcedure, publicProcedure, router, superAdminProcedure } from "../_core/trpc.js";
import { captureServerError } from "../_core/monitoring.js";
import { addOperationsNote, approveConsultationAsPartner, createAuditLog, createLeadSurvey, createReferralCode, deleteCareerCard, deleteHeroSlide, ensureMessageTemplates, getCampaign, getOperationsLead, getPartnerAdvancedAnalytics, getPartnerAnalytics, getPartnerSiteSettings, listCampaigns, listCareerCards, listContent, listHeroSlides, listMessageQueue, listOperationsLeads, listPartnerAppNotifications, listReferralCodes, listReferralUsages, listStaffUsers, listUsers, markPartnerAppNotificationRead, rejectConsultationAsPartner, setCampaignEnabled, setReferralCodeEnabled, updateMessageJobStatus, updateOperationsLead, updatePartnerSiteSettings, upsertCampaign, upsertCareerCard, upsertContent, upsertHeroSlide, upsertMessageTemplate } from "../db.js";
import { partnerGetSetting, partnerUpsertSetting, savePartnerCommission } from "../db/partnerSettings.js";
import { getLandingTexts, mergeLandingTexts } from "../db/landingTexts.js";
import { campaignInputSchema, contentInputSchema, contentTypeSchema } from "../db/partnerContentSchemas.js";
import { leadUpdateSchema, referralCodeInputSchema } from "../db/partnerTypes.js";
import { analyticsDaysInputSchema, commissionSchema, messageTemplateInputSchema, partnerSiteSettingsInputSchema, updateMessageJobInputSchema } from "../partnerSchemas.js";
import { assertSiteSettingsInput } from "../partnerSettingsGuard.js";
import { storagePut } from "../storage.js";
import { NOT_ADMIN_ERR_MSG } from "../../shared/const.js";
import { generatePartnerPortalToken, recordPortalToken, resolvePartnerBranchId } from "../db/partnerPortal.js";
import { assertLeadAccessById } from "../leadAccessHelpers.js";
import { maskName } from "../../shared/pii.js"; import { ROLE_RANK } from "../../shared/roles.js";
import { getOrganizationUnitFresh } from "../db/business.org.js";
import { generateUniqueReferralCode } from "../db/partnerReferrals.js";
import { resolveOwnerNames } from "../db/referralOwnerName.js";
import { upsertHeroSlideInputSchema, upsertCareerCardInputSchema, uploadImageInputSchema } from "../partnerAdminSchemas.js"; import { UPLOAD_MAX_BYTES, UPLOAD_MAX_LABEL } from "../../shared/uploadLimits.js";
import { partnerDocsAdminProcedures } from "../procedures/partnerDocsAdmin.js";
import { partnerDashboardProcedures } from "../procedures/partnerDashboard.js";
const MANAGER_PLUS = ["manager", "branch_manager", "president", "super_admin"];

export const partnerAdminRouter = router({
  ...partnerDocsAdminProcedures,
  ...partnerDashboardProcedures,
  leads: branchScopedProcedure.query(async ({ ctx }) => listOperationsLeads(250, ctx.branchScope.kind === "all" ? undefined : ctx.branchScope.ids)),
  staffUsers: branchScopedProcedure.query(async ({ ctx }) => {
    if (ctx.branchScope.kind === "all") return listStaffUsers();
    const branchIds = ctx.branchScope.ids, all = await listUsers(false);
    return all.filter((u) => u.branchId && branchIds.includes(u.branchId) && ["agent", "manager", "branch_manager", "president", "developer"].includes(u.role)).map((u) => ({ id: u.id, openId: u.openId, name: u.name ?? "", email: u.email ?? null, role: (u.role === "branch_manager" ? "manager" : u.role) as "agent" | "manager" | "president" | "developer" }));
  }),
  leadDetail: branchScopedProcedure.input(z.object({ id: z.string().min(1) })).query(async ({ input, ctx }) => {
    const detail = await getOperationsLead(input.id);
    if (!detail) return null;
    const bId = (detail.lead as any)?.branchId;
    return (ctx.branchScope.kind === "only" && (!bId || !ctx.branchScope.ids.includes(bId))) ? null : detail;
  }),
  updateLead: firebaseAgentProcedure.input(leadUpdateSchema).mutation(async ({ input, ctx }) => {
    await assertLeadAccessById(input.id, ctx.user);
    const res = await updateOperationsLead(input, ctx.user?.openId ?? ctx.user?.id ?? "admin");
    if (res && typeof res === "object") { delete (res as any).portalToken; delete (res as any).confirmationToken; }
    return res;
  }),
  addLeadNote: firebaseAgentProcedure.input(z.object({ consultationId: z.string().min(1), body: z.string().min(1) })).mutation(async ({ input, ctx }) => { await assertLeadAccessById(input.consultationId, ctx.user); return addOperationsNote(input.consultationId, ctx.user?.openId ?? ctx.user?.id ?? "admin", input.body); }),
  createSurvey: firebaseAdminProcedure.input(z.object({ consultationId: z.string().min(1) })).mutation(async ({ input, ctx }) => { await assertLeadAccessById(input.consultationId, ctx.user); return createLeadSurvey(input.consultationId); }),
  approvePartner: branchScopedProcedure.input(z.object({ consultationId: z.string().min(1) })).mutation(async ({ input, ctx }) => {
    if (!MANAGER_PLUS.includes(ctx.user?.role ?? "")) throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    await assertLeadAccessById(input.consultationId, ctx.user);
    const bId = await resolvePartnerBranchId(input.consultationId, true);
    if (!bId) throw new TRPCError({ code: "NOT_FOUND", message: "존재하지 않는 상담 신청입니다." });
    if (ctx.branchScope.kind === "only" && !ctx.branchScope.ids.includes(bId)) throw new TRPCError({ code: "FORBIDDEN", message: "해당 지점의 권한이 없습니다." });
    return (await import("../db/partnerApproval.js")).approvePartnerWithPortal({ consultationId: input.consultationId, branchId: bId, actorId: ctx.user?.openId ?? "firebase-admin", actorEmail: ctx.user?.email ?? null, mode: "manual" });
  }),
  rejectPartner: firebaseAdminProcedure.input(z.object({ consultationId: z.string().min(1) })).mutation(async ({ input, ctx }) => {
    await assertLeadAccessById(input.consultationId, ctx.user);
    await rejectConsultationAsPartner(input.consultationId);
    await createAuditLog({ actorId: ctx.user?.openId ?? "firebase-admin", actorEmail: ctx.user?.email ?? null, action: "partner.reject", entityType: "consultation", entityId: input.consultationId, afterJson: { rejected: true } });
    return { success: true };
  }),
  referralCodes: branchScopedProcedure.query(async ({ ctx }) => resolveOwnerNames(await listReferralCodes(ctx.branchScope.kind === "all" ? undefined : ctx.branchScope.ids))),
  searchPartners,
  createReferralCode: presidentProcedure.input(referralCodeInputSchema).mutation(async ({ input, ctx }) => {
    const branch = await getOrganizationUnitFresh(input.branchId);
    if (!branch) throw new TRPCError({ code: "BAD_REQUEST", message: "존재하지 않는 지점입니다." });
    const code = await generateUniqueReferralCode();
    const label = `${branch.name} ${input.ownerName}`;
    await createReferralCode({ code, label, ownerName: input.ownerName, phone: input.phone, branchId: input.branchId });
    const actorId = ctx.user?.openId ?? ctx.user?.id ?? "president", auditAction = "referral.manual_issue";
    await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: auditAction, entityType: "referralCode", entityId: code, afterJson: { branchId: input.branchId, ownerName: input.ownerName } });
    return { code };
  }),
  changeReferralCode: presidentProcedure.input(z.object({ oldCode: z.string().min(1), newCode: z.string().trim().toUpperCase().min(4).max(32).regex(/^[A-Z0-9-]+$/, "영문 대문자, 숫자, 하이픈만 사용할 수 있습니다.") })).mutation(async ({ input, ctx }) => {
    const { changeReferralCode } = await import("../db/partnerReferrals.js");
    let result;
    try { result = await changeReferralCode(input.oldCode, input.newCode); } catch (err: any) {
      if (err instanceof TRPCError) throw err;
      if (err?.code === "PRECONDITION_FAILED" || err?.message?.includes("한 번에 옮길 수 없습니다")) throw new TRPCError({ code: "PRECONDITION_FAILED", message: err.message });
      if (err?.message === "이미 사용 중인 추천인 코드입니다.") throw new TRPCError({ code: "CONFLICT", message: err.message });
      throw new TRPCError({ code: "BAD_REQUEST", message: err?.message || "추천인 코드 변경 실패" });
    }
    const actorId = ctx.user?.openId ?? ctx.user?.id ?? "president";
    await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "referral.change_code", entityType: "referral_code", entityId: input.newCode, afterJson: { oldCode: input.oldCode, newCode: input.newCode, migratedUsagesCount: result.migratedUsagesCount, migratedConsultationCount: result.migratedConsultationCount } });
    return result;
  }),
  setReferralCodeEnabled: superAdminProcedure.input(z.object({ id: z.string().min(1), enabled: z.boolean() })).mutation(async ({ input, ctx }) => { const result = await setReferralCodeEnabled(input.id, input.enabled); const actorId = ctx.user?.openId ?? "firebase-admin"; await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "referral_code.set_enabled", entityType: "referral_code", entityId: input.id, afterJson: { enabled: input.enabled } }); return result; }),
  referralPerformance: branchScopedProcedure.input(z.object({ code: z.string().optional() })).query(async ({ input, ctx }) => {
    const { getReferralPerformanceData } = await import("../db/referralPerformanceCalc.js");
    return getReferralPerformanceData({ branchScope: ctx.branchScope, userRole: ctx.user?.role, code: input.code });
  }),
  templates: firebaseAdminProcedure.query(() => ensureMessageTemplates()),
  upsertTemplate: firebaseAdminProcedure.input(messageTemplateInputSchema).mutation(({ input }) => upsertMessageTemplate(input)),
  messageQueue: presidentProcedure.query(() => listMessageQueue()),
  updateMessageJob: presidentProcedure.input(updateMessageJobInputSchema).mutation(({ input }) => updateMessageJobStatus(input.id, input.status, input.error)),
  analytics: branchScopedProcedure.input(analyticsDaysInputSchema).query(async ({ input, ctx }) => getPartnerAnalytics(new Date(Date.now() - input.days * 24 * 60 * 60 * 1000), ctx.branchScope.kind === "all" ? undefined : ctx.branchScope.ids)),
  advancedAnalytics: branchScopedProcedure.query(async ({ ctx }) => getPartnerAdvancedAnalytics(ctx.branchScope.kind === "all" ? undefined : ctx.branchScope.ids)),
  notifications: firebaseAdminProcedure.query(({ ctx }) => listPartnerAppNotifications((({ president: ["agent", "manager", "admin"], super_admin: ["agent", "manager", "admin"], manager: ["agent", "manager"], branch_manager: ["agent", "manager"] } as Record<string, Array<"agent" | "manager" | "admin">>)[ctx.user?.role ?? ""]) ?? ["agent"], ctx.user)),
  readNotification: firebaseAdminProcedure.input(z.object({ id: z.string().min(1) })).mutation(({ input, ctx }) => markPartnerAppNotificationRead(input.id, ctx.user)),
  settings: presidentProcedure.query(async () => {
    const base = await getPartnerSiteSettings(), rawQuest = await partnerGetSetting("questRewards");
    let questRewards = { q1Reward: "스타벅스 커피 쿠폰", q2Reward: "활동지원금 5만원", q3Reward: "첫 계약 축하금 10만원" };
    if (rawQuest) { try { questRewards = JSON.parse(rawQuest); } catch (err) { console.warn("[questRewards parse error]", err); } }
    return { ...base, questRewards };
  }),
  landingTexts: presidentProcedure.query(() => getLandingTexts()),
  updateLandingTexts: presidentProcedure.input(z.object({ patch: z.record(z.string(), z.string().nullable()) })).mutation(({ input }) => mergeLandingTexts(input.patch)),
  updateSettings: presidentProcedure.input(z.record(z.string(), z.any())).mutation(async ({ input, ctx }) => {
    assertSiteSettingsInput(input); if (input.questRewards) await partnerUpsertSetting("questRewards", JSON.stringify(input.questRewards));
    await updatePartnerSiteSettings(input as any);
    await createAuditLog({ action: "partner_settings_updated", actorId: ctx.user?.openId ?? ctx.user?.id ?? "president", actorEmail: ctx.user?.email ?? null, entityType: "site_settings", entityId: "partnerSiteSettings", afterJson: input });
    return { success: true };
  }),
  saveCommission: presidentProcedure.input(commissionSchema).mutation(async ({ input, ctx }) => {
    await savePartnerCommission(input);
    await createAuditLog({ action: "partner_commission_updated", actorId: ctx.user?.openId ?? ctx.user?.id ?? "president", actorEmail: ctx.user?.email ?? null, entityType: "site_settings", entityId: "commission", afterJson: input });
    return { success: true };
  }),
  content: firebaseAdminProcedure.input(z.object({ type: contentTypeSchema.optional(), locale: z.string().min(2).max(8).default("ko") })).query(({ input }) => listContent(input.type, input.locale)),
  upsertContent: firebaseAdminProcedure.input(contentInputSchema).mutation(({ input }) => upsertContent(input.contentType === "testimonial" && input.name ? { ...input, name: maskName(input.name) } : input)),
  campaigns: firebaseAdminProcedure.query(() => listCampaigns()),
  getCampaign: publicProcedure.input(z.object({ slug: z.string().min(1) })).query(({ input }) => getCampaign(input.slug)),
  upsertCampaign: firebaseAdminProcedure.input(campaignInputSchema).mutation(({ input }) => upsertCampaign(input)),
  setCampaignEnabled: firebaseAdminProcedure.input(z.object({ id: z.string().min(1), enabled: z.boolean() })).mutation(async ({ input, ctx }) => { await setCampaignEnabled(input.id, input.enabled); await createAuditLog({ action: "partner_campaign.toggle", actorId: ctx.user?.openId ?? "admin", actorEmail: ctx.user?.email ?? null, entityType: "campaign", entityId: input.id, afterJson: { enabled: input.enabled } }); return { success: true }; }),
  heroSlides: presidentProcedure.query(() => listHeroSlides()),
  upsertHeroSlide: presidentProcedure.input(upsertHeroSlideInputSchema).mutation(({ input }) => upsertHeroSlide(input)),
  deleteHeroSlide: presidentProcedure.input(z.object({ id: z.string().min(1) })).mutation(async ({ input, ctx }) => { await deleteHeroSlide(input.id); void createAuditLog({ actorId: ctx.user?.openId ?? "president", actorEmail: ctx.user?.email ?? null, action: "partner_cms.delete", entityType: "hero_slide", entityId: input.id, afterJson: { id: input.id, kind: "heroSlide" } }).catch((err) => captureServerError(err, { stage: "partnerAdmin.deleteHeroSlide.audit" })); return { success: true }; }),
  careerCards: presidentProcedure.query(() => listCareerCards()),
  upsertCareerCard: presidentProcedure.input(upsertCareerCardInputSchema).mutation(({ input }) => upsertCareerCard(input)),
  deleteCareerCard: presidentProcedure.input(z.object({ id: z.string().min(1) })).mutation(async ({ input, ctx }) => { await deleteCareerCard(input.id); void createAuditLog({ actorId: ctx.user?.openId ?? "president", actorEmail: ctx.user?.email ?? null, action: "partner_cms.delete", entityType: "career_card", entityId: input.id, afterJson: { id: input.id, kind: "careerCard" } }).catch((err) => captureServerError(err, { stage: "partnerAdmin.deleteCareerCard.audit" })); return { success: true }; }),
  uploadImage: presidentProcedure.input(uploadImageInputSchema).mutation(async ({ input }) => {
    let validated; try { validated = validateUploadFile({ base64: input.base64, declaredMime: input.mimeType, fileName: input.fileName, allowedMimes: ["image/jpeg", "image/png", "image/webp"] }); } catch (err: any) { throw new TRPCError({ code: "BAD_REQUEST", message: err?.message || "이미지 유효성 검증에 실패했습니다." }); }
    if (validated.buffer.length > UPLOAD_MAX_BYTES) throw new TRPCError({ code: "BAD_REQUEST", message: `이미지 크기는 ${UPLOAD_MAX_LABEL}를 초과할 수 없습니다.` });
    return storagePut(`partners-assets/${input.folder}/${validated.safeFileName}`, validated.buffer, validated.detectedMime);
  }),
  exportSettlementCsv: presidentProcedure.input(z.object({ year: z.number().int().optional(), month: z.number().int().optional(), branchId: z.string().optional() })).mutation(async ({ input, ctx }) => {
    try {
      const [dy, dm] = monthKeyKst().split("-").map(Number);
      const year = input.year ?? dy, month = input.month ?? dm;
      return (await import("../db/partnerSettlementExport.js")).exportPartnerSettlementCsv({ year, month, actorId: ctx.user?.openId ?? "admin", actorEmail: ctx.user?.email ?? null, branchId: input.branchId });
    } catch (err: any) {
      if (err?.isCommissionUnset || err?.code === "COMMISSION_NOT_CONFIGURED" || err?.message?.includes("commission_tiers") || err?.message?.includes("수수료")) {
        throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "수수료 CMS 미설정: 수수료 정책이 설정되지 않아 정산 내보내기를 진행할 수 없습니다.", cause: err });
      }
      throw err;
    }
  }),
  revealBankAccount: presidentProcedure.input(z.object({ partnerId: z.string() })).mutation(async ({ input, ctx }) => {
    return (await import("../db/partnerBankAccounts.js")).revealPartnerBankAccount(input.partnerId, { id: ctx.user.openId, name: ctx.user.name || "president", role: ctx.user.role, email: ctx.user.email });
  }),
  bankAccountView: branchScopedProcedure.input(z.object({ partnerId: z.string().min(1) })).query(async ({ input, ctx }) => {
    if (!MANAGER_PLUS.includes(ctx.user?.role ?? "")) throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    const lead = await assertLeadAccessById(input.partnerId, ctx.user), bId = (lead as any)?.branchId;
    if (ctx.branchScope.kind === "only" && (!bId || !ctx.branchScope.ids.includes(bId))) throw new TRPCError({ code: "FORBIDDEN", message: "해당 지점의 권한이 없습니다." });
    return (await import("../db/partnerBankAccounts.js")).getPartnerBankAccountAdminView(input.partnerId);
  }),
  contractView: branchScopedProcedure.input(z.object({ partnerId: z.string().min(1) })).query(async ({ input, ctx }) => {
    if (!MANAGER_PLUS.includes(ctx.user?.role ?? "")) throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    const lead = await assertLeadAccessById(input.partnerId, ctx.user), bId = (lead as any)?.branchId;
    if (ctx.branchScope.kind === "only" && (!bId || !ctx.branchScope.ids.includes(bId))) throw new TRPCError({ code: "FORBIDDEN", message: "해당 지점의 권한이 없습니다." });
    return (await import("../db/partnerContract.js")).getPartnerContract(input.partnerId);
  }),
  setContract: branchScopedProcedure.input(z.object({ partnerId: z.string().min(1), status: z.enum(["none", "sent", "signed", "declined", "expired"]).optional(), url: z.string().nullable().optional(), externalId: z.string().max(200).nullable().optional(), documentUrl: z.string().nullable().optional(), version: z.string().max(50).nullable().optional() })).mutation(async ({ input, ctx }) => {
    if (!MANAGER_PLUS.includes(ctx.user?.role ?? "")) throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    const lead = await assertLeadAccessById(input.partnerId, ctx.user), bId = (lead as any)?.branchId;
    if (ctx.branchScope.kind === "only" && (!bId || !ctx.branchScope.ids.includes(bId))) throw new TRPCError({ code: "FORBIDDEN", message: "해당 지점의 권한이 없습니다." });
    return (await import("../db/partnerContract.js")).setPartnerContractByAdmin({ id: input.partnerId, status: input.status, url: input.url, externalId: input.externalId, documentUrl: input.documentUrl, version: input.version }, { actorId: ctx.user?.openId ?? ctx.user?.id ?? "admin", actorEmail: ctx.user?.email ?? null, role: ctx.user?.role });
  }),
  settlementSummary: presidentProcedure.input(z.object({ yearMonth: z.string().default(() => monthKeyKst()) })).query(async ({ input }) => (await import("../db/partnerSettlementExport.js")).getMonthlySettlementSummary(input.yearMonth)),
  activePortalTokens: branchScopedProcedure.input(z.object({ partnerId: z.string().min(1) })).query(async ({ input, ctx }) => {
    if (!MANAGER_PLUS.includes(ctx.user?.role ?? "")) throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    const bId = await resolvePartnerBranchId(input.partnerId);
    if (!bId) throw new TRPCError({ code: "NOT_FOUND", message: "존재하지 않는 파트너입니다." });
    if (ctx.branchScope.kind === "only" && !ctx.branchScope.ids.includes(bId)) throw new TRPCError({ code: "FORBIDDEN", message: "해당 지점의 권한이 없습니다." });
    const snap = await (await import("../_core/firestore.js")).firestore.collection("partnerPortalTokens").where("partnerId", "==", input.partnerId).limit(500).get();
    const now = Math.floor(Date.now() / 1000);
    return snap.docs.map((d) => {
      const data = d.data(), ca = data.createdAt, createdAt = ca?.toDate ? ca.toDate().toISOString() : (typeof ca === "string" ? ca : new Date().toISOString());
      return { jti: d.id, partnerId: data.partnerId, branchId: data.branchId || "main", code: data.code || "", createdAt, exp: data.exp || 0, revokedAt: data.revokedAt || null };
    }).filter((t) => !t.revokedAt && t.exp > now && (ctx.branchScope.kind !== "only" || ctx.branchScope.ids.includes(t.branchId))).slice(0, 100);
  }),
  revokePortalToken: branchScopedProcedure.input(z.object({ jti: z.string().min(1), reason: z.string().optional() })).mutation(async ({ input, ctx }) => {
    if (!MANAGER_PLUS.includes(ctx.user?.role ?? "")) throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    const tokSnap = await (await import("../_core/firestore.js")).firestore.collection("partnerPortalTokens").doc(input.jti).get();
    if (!tokSnap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "존재하지 않는 포털 토큰입니다." });
    const bId = tokSnap.data()?.branchId || "main";
    if (ctx.branchScope.kind === "only" && !ctx.branchScope.ids.includes(bId)) throw new TRPCError({ code: "FORBIDDEN", message: "해당 지점의 토큰을 폐기할 권한이 없습니다." });
    await (await import("../db/partnerPortal.js")).revokePortalToken(input.jti, input.reason);
    await createAuditLog({ actorId: ctx.user?.openId ?? ctx.user?.id ?? "admin", actorEmail: ctx.user?.email ?? null, action: "partner.revoke_portal_token", entityType: "partner_token", entityId: input.jti, afterJson: { reason: input.reason ?? "admin_revoked", revokedAt: new Date() } });
    return { success: true };
  }),
  markPortalLinkSent: firebaseAdminProcedure.input(z.object({ consultationId: z.string().min(1), sent: z.boolean().default(true) })).mutation(async ({ input, ctx }) => {
    const res = await (await import("../db/partnerLeads.js")).markPortalLinkSent(input.consultationId, input.sent);
    await createAuditLog({ actorId: ctx.user?.openId ?? ctx.user?.id ?? "admin", actorEmail: ctx.user?.email ?? null, action: "partner.portal_link_sent", entityType: "consultation", entityId: input.consultationId, afterJson: { portalLinkSentAt: res.portalLinkSentAt } });
    return res;
  }),
});
