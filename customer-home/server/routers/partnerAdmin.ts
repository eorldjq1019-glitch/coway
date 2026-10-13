import crypto from "crypto";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { detectFileSignature, validateUploadFile } from "../../shared/fileSignature.js";
import { monthKeyKst } from "../../shared/kst.js";
import { searchPartners } from "../procedures/partnerLookup.js";
import { branchScopedProcedure, firebaseAdminProcedure, firebaseAgentProcedure, presidentProcedure, publicProcedure, router, superAdminProcedure } from "../_core/trpc.js";
import { captureServerError } from "../_core/monitoring.js";
import { addOperationsNote, approveConsultationAsPartner, createAuditLog, createLeadSurvey, createReferralCode, deleteCareerCard, deleteHeroSlide, ensureMessageTemplates, getCampaign, getOperationsLead, getPartnerAdvancedAnalytics, getPartnerAnalytics, getPartnerSiteSettings, listCampaigns, listCareerCards, listContent, listHeroSlides, listMessageQueue, listOperationsLeads, listPartnerAppNotifications, listReferralCodes, listReferralUsages, listStaffUsers, markPartnerAppNotificationRead, rejectConsultationAsPartner, setCampaignEnabled, setReferralCodeEnabled, updateMessageJobStatus, updateOperationsLead, updatePartnerSiteSettings, upsertCampaign, upsertCareerCard, upsertContent, upsertHeroSlide, upsertMessageTemplate } from "../db.js";
import { partnerGetSetting, partnerUpsertSetting, savePartnerCommission } from "../db/partnerSettings.js";
import { campaignInputSchema, contentInputSchema, contentTypeSchema } from "../db/partnerContentSchemas.js";
import { leadUpdateSchema, referralCodeInputSchema } from "../db/partnerTypes.js";
import { analyticsDaysInputSchema, commissionSchema, messageTemplateInputSchema, partnerSiteSettingsInputSchema, updateMessageJobInputSchema } from "../partnerSchemas.js";
import { assertSiteSettingsInput } from "../partnerSettingsGuard.js";
import { storagePut } from "../storage.js";
import { NOT_ADMIN_ERR_MSG } from "../../shared/const.js";
import { generatePartnerPortalToken, recordPortalToken, resolvePartnerBranchId } from "../db/partnerPortal.js";
import { assertLeadAccessById } from "../leadAccessHelpers.js";
import { maskName } from "../../shared/pii.js"; import { ROLE_RANK } from "../../shared/roles.js";
import { listOrganizationUnits } from "../db/business.org.js";
import { generateReferralCode } from "../db/referralCodeGenerator.js"; import { flagGuard } from "../_core/flagGuard.js";

const MANAGER_PLUS = ["manager", "branch_manager", "president", "super_admin"];

export const partnerAdminRouter = router({
  leads: branchScopedProcedure.query(async ({ ctx }) => listOperationsLeads(250, ctx.branchScope.kind === "all" ? undefined : ctx.branchScope.ids)),
  staffUsers: firebaseAgentProcedure.query(() => listStaffUsers()),
  leadDetail: branchScopedProcedure.input(z.object({ id: z.string().min(1) })).query(async ({ input, ctx }) => {
    const detail = await getOperationsLead(input.id);
    if (!detail) return null;
    const bId = (detail.lead as any)?.branchId;
    if (ctx.branchScope.kind === "only" && (!bId || !ctx.branchScope.ids.includes(bId))) return null;
    return detail;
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
    const result = await approveConsultationAsPartner(input.consultationId);
    const actorId = ctx.user?.openId ?? "firebase-admin", jti = crypto.randomUUID(), exp = Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60;
    const partnerCode = result.referralCode || (result as any).code || "", portalToken = generatePartnerPortalToken({ partnerId: input.consultationId, branchId: bId, code: partnerCode, jti });
    await recordPortalToken(jti, { partnerId: input.consultationId, branchId: bId, code: partnerCode, exp });
    const portalUrl = `/partner/p/${portalToken}`, { preparePartnerPortalSms } = await import("../../shared/consultationCore.js"), smsText = preparePartnerPortalSms((result as any).partnerName || "파트너", portalUrl);
    const { consultationDoc } = await import("../db/collections.js");
    await consultationDoc(input.consultationId).set({ partnerPortalJti: jti, portalLinkSentAt: null }, { merge: true });
    await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "partner.approve", entityType: "consultation", entityId: input.consultationId, afterJson: { approved: true, referralCode: partnerCode, jti } });
    return { ...result, referralCode: partnerCode, portalToken, portalUrl, smsText };
  }),
  rejectPartner: firebaseAdminProcedure.input(z.object({ consultationId: z.string().min(1) })).mutation(async ({ input, ctx }) => {
    await assertLeadAccessById(input.consultationId, ctx.user);
    await rejectConsultationAsPartner(input.consultationId);
    await createAuditLog({ actorId: ctx.user?.openId ?? "firebase-admin", actorEmail: ctx.user?.email ?? null, action: "partner.reject", entityType: "consultation", entityId: input.consultationId, afterJson: { rejected: true } });
    return { success: true };
  }),
  referralCodes: firebaseAdminProcedure.query(() => listReferralCodes()),
  searchPartners,
  createReferralCode: presidentProcedure.input(referralCodeInputSchema).mutation(async ({ input }) => {
    const units = await listOrganizationUnits(), branch = units.find((u) => u.id === input.branchId);
    if (!branch) throw new TRPCError({ code: "BAD_REQUEST", message: "존재하지 않는 지점입니다." });
    if (!branch.code) throw new TRPCError({ code: "BAD_REQUEST", message: "선택한 지점에 코드가 설정되어 있지 않습니다. 운영 설정에서 지점 코드를 먼저 등록해 주세요." });
    const existing = await listReferralCodes(), generatedCode = generateReferralCode(branch.code, existing.map((c) => c.code));
    if (existing.some((c) => c.code === generatedCode)) throw new TRPCError({ code: "CONFLICT", message: "코드 생성 중 충돌이 발생했습니다. 다시 시도해 주세요." });
    const label = `${branch.name} ${input.ownerName}`;
    await createReferralCode({ code: generatedCode, label, ownerName: input.ownerName, phone: input.phone, branchId: input.branchId });
    return { code: generatedCode };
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
    const branchIds = ctx.branchScope.kind === "all" ? undefined : ctx.branchScope.ids;
    const [codes, usages] = await Promise.all([listReferralCodes(branchIds), listReferralUsages(input.code)]);
    const usagesByCode = new Map<string, typeof usages>();
    for (const u of usages) { const list = usagesByCode.get(u.referralCode) ?? []; list.push(u); usagesByCode.set(u.referralCode, list); }
    const targetCodes = input.code ? codes.filter((c) => c.code === input.code) : codes;
    const codeLookup = new Map(codes.map((c) => [c.code, c]));
    const allKeys = ctx.branchScope.kind === "all"
      ? Array.from(new Set([...targetCodes.map((c) => c.code), ...(input.code ? [input.code] : Array.from(usagesByCode.keys()))]))
      : targetCodes.map((c) => c.code);
    return allKeys.map((codeKey) => {
      const meta = codeLookup.get(codeKey);
      const itemUsages = usagesByCode.get(codeKey) ?? [];
      const totalMonthly = itemUsages.reduce((sum, u) => sum + (Number(u.monthlyTotal) || 0), 0);
      return { code: codeKey, label: meta?.label ?? codeKey, ownerName: meta?.ownerName ?? null, enabled: meta?.enabled ?? true, usageCount: itemUsages.length, totalMonthly, recentUsages: itemUsages.slice(0, 5).map((u) => (ROLE_RANK[ctx.user?.role ?? ""] ?? 0) < ROLE_RANK.manager ? { ...u, customerName: maskName(u.customerName) } : u), createdAt: meta?.createdAt ?? null };
    }).sort((a, b) => b.usageCount - a.usageCount || b.totalMonthly - a.totalMonthly);
  }),
  templates: firebaseAdminProcedure.query(() => ensureMessageTemplates()),
  upsertTemplate: firebaseAdminProcedure.input(messageTemplateInputSchema).mutation(({ input }) => upsertMessageTemplate(input)),
  messageQueue: firebaseAdminProcedure.query(() => listMessageQueue()),
  updateMessageJob: firebaseAdminProcedure.input(updateMessageJobInputSchema).mutation(({ input }) => updateMessageJobStatus(input.id, input.status, input.error)),
  analytics: firebaseAdminProcedure.input(analyticsDaysInputSchema).query(({ input }) => getPartnerAnalytics(new Date(Date.now() - input.days * 24 * 60 * 60 * 1000))),
  advancedAnalytics: firebaseAdminProcedure.query(() => getPartnerAdvancedAnalytics()),
  notifications: firebaseAdminProcedure.query(({ ctx }) => listPartnerAppNotifications((({ president: ["agent", "manager", "admin"], super_admin: ["agent", "manager", "admin"], manager: ["agent", "manager"], branch_manager: ["agent", "manager"] } as Record<string, Array<"agent" | "manager" | "admin">>)[ctx.user?.role ?? ""]) ?? ["agent"])),
  readNotification: firebaseAdminProcedure.input(z.object({ id: z.string().min(1) })).mutation(({ input }) => markPartnerAppNotificationRead(input.id)),
  settings: presidentProcedure.query(async () => {
    const base = await getPartnerSiteSettings(), rawQuest = await partnerGetSetting("questRewards");
    let questRewards = { q1Reward: "스타벅스 커피 쿠폰", q2Reward: "활동지원금 5만원", q3Reward: "첫 계약 축하금 10만원" };
    if (rawQuest) { try { questRewards = JSON.parse(rawQuest); } catch (err) { console.warn("[questRewards parse error]", err); } }
    return { ...base, questRewards };
  }),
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
  upsertHeroSlide: presidentProcedure.input(z.object({ id: z.string().optional(), imageUrl: z.string().min(1), alt: z.string().default(""), eyebrow: z.string().default(""), headline: z.string().min(1), order: z.number().int().default(0), enabled: z.boolean().default(true) })).mutation(({ input }) => upsertHeroSlide(input)),
  deleteHeroSlide: presidentProcedure.input(z.object({ id: z.string().min(1) })).mutation(async ({ input, ctx }) => { await deleteHeroSlide(input.id); void createAuditLog({ actorId: ctx.user?.openId ?? "president", actorEmail: ctx.user?.email ?? null, action: "partner_cms.delete", entityType: "hero_slide", entityId: input.id, afterJson: { id: input.id, kind: "heroSlide" } }).catch((err) => captureServerError(err, { stage: "partnerAdmin.deleteHeroSlide.audit" })); return { success: true }; }),
  careerCards: presidentProcedure.query(() => listCareerCards()),
  upsertCareerCard: presidentProcedure.input(z.object({ id: z.string().optional(), imageUrl: z.string().default(""), alt: z.string().default(""), pretext: z.string().default(""), title: z.string().min(1), story: z.string().default(""), tag: z.string().default(""), order: z.number().int().default(0), enabled: z.boolean().default(true) })).mutation(({ input }) => upsertCareerCard(input)),
  deleteCareerCard: presidentProcedure.input(z.object({ id: z.string().min(1) })).mutation(async ({ input, ctx }) => { await deleteCareerCard(input.id); void createAuditLog({ actorId: ctx.user?.openId ?? "president", actorEmail: ctx.user?.email ?? null, action: "partner_cms.delete", entityType: "career_card", entityId: input.id, afterJson: { id: input.id, kind: "careerCard" } }).catch((err) => captureServerError(err, { stage: "partnerAdmin.deleteCareerCard.audit" })); return { success: true }; }),
  uploadImage: presidentProcedure.input(z.object({ folder: z.enum(["hero-slides", "career-cards"]), fileName: z.string().min(1).max(120).regex(/^[\w.-]{1,120}$/), mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"]).default("image/jpeg"), base64: z.string().min(1) })).mutation(async ({ input }) => {
    let validated;
    try { validated = validateUploadFile({ base64: input.base64, declaredMime: input.mimeType, fileName: input.fileName, allowedMimes: ["image/jpeg", "image/png", "image/webp"] }); }
    catch (err: any) { throw new TRPCError({ code: "BAD_REQUEST", message: err?.message || "이미지 유효성 검증에 실패했습니다." }); }
    if (validated.buffer.length > 5 * 1024 * 1024) throw new TRPCError({ code: "BAD_REQUEST", message: "이미지 크기는 5MB를 초과할 수 없습니다." });
    return storagePut(`partners-assets/${input.folder}/${validated.safeFileName}`, validated.buffer, validated.detectedMime);
  }),
  exportSettlementCsv: presidentProcedure.use(flagGuard("payout_settlement")).input(z.object({ year: z.number().int().optional(), month: z.number().int().optional(), branchId: z.string().optional() })).mutation(async ({ input, ctx }) => {
    try {
      const [dy, dm] = monthKeyKst().split("-").map(Number);
      const year = input.year ?? dy, month = input.month ?? dm;
      const { exportPartnerSettlementCsv } = await import("../db/partnerSettlementExport.js");
      return await exportPartnerSettlementCsv({ year, month, actorId: ctx.user?.openId ?? "admin", actorEmail: ctx.user?.email ?? null, branchId: input.branchId });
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
  settlementSummary: firebaseAgentProcedure.input(z.object({ yearMonth: z.string().default(() => monthKeyKst()) })).query(async ({ input }) => (await import("../db/partnerSettlementExport.js")).getMonthlySettlementSummary(input.yearMonth)),
  activePortalTokens: branchScopedProcedure.input(z.object({ partnerId: z.string().min(1) })).query(async ({ input, ctx }) => {
    if (!MANAGER_PLUS.includes(ctx.user?.role ?? "")) throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    const bId = await resolvePartnerBranchId(input.partnerId);
    if (!bId) throw new TRPCError({ code: "NOT_FOUND", message: "존재하지 않는 파트너입니다." });
    if (ctx.branchScope.kind === "only" && !ctx.branchScope.ids.includes(bId)) throw new TRPCError({ code: "FORBIDDEN", message: "해당 지점의 권한이 없습니다." });
    const { firestore } = await import("../_core/firestore.js");
    const snap = await firestore.collection("partnerPortalTokens").where("partnerId", "==", input.partnerId).limit(500).get();
    const now = Math.floor(Date.now() / 1000);
    return snap.docs.map((d) => {
      const data = d.data(), ca = data.createdAt;
      const createdAt = ca?.toDate ? ca.toDate().toISOString() : (typeof ca === "string" ? ca : new Date().toISOString());
      return { jti: d.id, partnerId: data.partnerId, branchId: data.branchId || "main", code: data.code || "", createdAt, exp: data.exp || 0, revokedAt: data.revokedAt || null };
    }).filter((t) => !t.revokedAt && t.exp > now && (ctx.branchScope.kind !== "only" || ctx.branchScope.ids.includes(t.branchId))).slice(0, 100);
  }),
  revokePortalToken: branchScopedProcedure.input(z.object({ jti: z.string().min(1), reason: z.string().optional() })).mutation(async ({ input, ctx }) => {
    if (!MANAGER_PLUS.includes(ctx.user?.role ?? "")) throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    const { firestore } = await import("../_core/firestore.js");
    const tokSnap = await firestore.collection("partnerPortalTokens").doc(input.jti).get();
    if (!tokSnap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "존재하지 않는 포털 토큰입니다." });
    const bId = tokSnap.data()?.branchId || "main";
    if (ctx.branchScope.kind === "only" && !ctx.branchScope.ids.includes(bId)) throw new TRPCError({ code: "FORBIDDEN", message: "해당 지점의 토큰을 폐기할 권한이 없습니다." });
    await (await import("../db/partnerPortal.js")).revokePortalToken(input.jti, input.reason);
    await createAuditLog({ actorId: ctx.user?.openId ?? ctx.user?.id ?? "admin", actorEmail: ctx.user?.email ?? null, action: "partner.revoke_portal_token", entityType: "partner_token", entityId: input.jti, afterJson: { reason: input.reason ?? "admin_revoked", revokedAt: new Date() } });
    return { success: true };
  }),
  markPortalLinkSent: firebaseAdminProcedure.input(z.object({ consultationId: z.string().min(1), sent: z.boolean().default(true) })).mutation(async ({ input, ctx }) => {
    const { markPortalLinkSent } = await import("../db/partnerLeads.js");
    const res = await markPortalLinkSent(input.consultationId, input.sent);
    await createAuditLog({ actorId: ctx.user?.openId ?? ctx.user?.id ?? "admin", actorEmail: ctx.user?.email ?? null, action: "partner.portal_link_sent", entityType: "consultation", entityId: input.consultationId, afterJson: { portalLinkSentAt: res.portalLinkSentAt } });
    return res;
  }),
});
