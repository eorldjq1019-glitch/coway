import crypto from "crypto";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, branchScopedProcedure, firebaseAuthedProcedure } from "../_core/trpc.js";
import { flagGuard } from "../_core/flagGuard.js";
import { generatePartnerPortalToken, verifyPartnerPortalToken, recordPortalToken, resolvePartnerBranchId, getPartnerPortalSummary, getPartnerPortalInbox, referralCodeOwner } from "../db/partnerPortal.js";
import { getPartnerReviewPublic } from "../db/partnerOnboarding.js";
import { savePartnerDoc, getPartnerDocs } from "../db/partnerDocs.js";
import { signPartnerDocs } from "../db/partnerDocSign.js";
import { savePartnerBankAccount, getPartnerBankAccountMasked, SUPPORTED_BANKS } from "../db/partnerBankAccounts.js";
import { createAuditLog, getSystemConfig } from "../db.js";
import { captureServerError } from "../_core/monitoring.js";
import { privatePut } from "../storagePrivate.js";
import { validateUploadFile } from "../../shared/fileSignature.js";
import { checkRateGuardLimit } from "../db/rateGuard.js";
import { NOT_ADMIN_ERR_MSG } from "../../shared/const.js";
import { assertRateLimit } from "../rateLimit.js";
import { getClientIp } from "./securityMfa.js";

const MANAGER_PLUS = ["manager", "branch_manager", "president", "super_admin"];

export const partnerPortalRouter = router({
  myProfile: firebaseAuthedProcedure.query(async ({ ctx }) => ({
    openId: ctx.user.openId, referralCode: (ctx.user as any).referralCode || ctx.user.openId,
    status: (ctx.user as any).status || "active", role: ctx.user.role, branchId: ctx.user.branchId || "main",
  })),

  myReferralCode: firebaseAuthedProcedure.query(async ({ ctx }) => {
    const code = (ctx.user as any).referralCode || ctx.user.openId;
    const cfg = await getSystemConfig("site_url").catch(() => null);
    const base = (typeof cfg?.valueJson === "string" ? cfg.valueJson : (cfg?.valueJson as any)?.url) || ctx.req?.get?.("origin") || ctx.req?.headers?.origin || "";
    const cleanBase = typeof base === "string" ? base.trim().replace(/\/$/, "") : "";
    return { code, shareUrl: cleanBase ? `${cleanBase}/?rc=${encodeURIComponent(code)}` : "" };
  }),

  issueToken: branchScopedProcedure
    .input(z.object({ partnerId: z.string(), code: z.string() }))
    .mutation(async ({ input, ctx }) => {
      if (!MANAGER_PLUS.includes(ctx.user?.role ?? "")) throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
      const bId = await resolvePartnerBranchId(input.partnerId);
      if (!bId) throw new TRPCError({ code: "NOT_FOUND", message: "존재하지 않는 파트너입니다." });
      if (ctx.branchScope.kind === "only" && !ctx.branchScope.ids.includes(bId)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "해당 지점의 권한이 없습니다." });
      }
      const { firestore } = await import("../_core/firestore.js");
      let codeDoc: any = null;
      const directSnap = await firestore.collection("referralCodes").doc(input.code).get();
      if (directSnap?.exists) {
        codeDoc = directSnap.data();
      } else {
        const qSnap = await firestore.collection("referralCodes").where("code", "==", input.code).limit(1).get();
        if (qSnap && !qSnap.empty && qSnap.docs?.length) codeDoc = qSnap.docs[0].data();
      }
      if (!codeDoc) throw new TRPCError({ code: "NOT_FOUND", message: "존재하지 않는 추천인 코드입니다." });
      if (codeDoc.enabled === false) throw new TRPCError({ code: "BAD_REQUEST", message: "비활성화된 추천인 코드입니다." });
      const owner = referralCodeOwner(codeDoc);
      if (!owner || owner !== input.partnerId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "해당 파트너 소유의 추천인 코드가 아닙니다." });
      }
      if (!codeDoc.branchId || codeDoc.branchId !== bId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "코드 지점과 파트너 지점이 일치하지 않습니다." });
      }
      const jti = crypto.randomUUID();
      const exp = Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60;
      const token = generatePartnerPortalToken({ partnerId: input.partnerId, branchId: bId, code: input.code, jti });
      await recordPortalToken(jti, { partnerId: input.partnerId, branchId: bId, code: input.code, exp });
      const actorId = ctx.user?.openId ?? "manager";
      await createAuditLog({
        actorId, actorEmail: ctx.user?.email ?? null, action: "partner_portal.issue_token",
        entityType: "partner", entityId: input.partnerId,
        afterJson: { branchId: bId, code: input.code, expiresInDays: 30, jti },
      });
      return { token, expiresInDays: 30, jti };
    }),

  summary: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input, ctx }) => {
      await assertRateLimit(`token:partnerPortal.summary:${getClientIp(ctx.req)}`, { maxRequests: 30, windowMs: 60 * 1000 });
      const payload = await verifyPartnerPortalToken(input.token);
      if (!payload) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "링크가 만료되었습니다. 담당자에게 새 링크를 요청하세요" });
      }
      try {
        return await getPartnerPortalSummary(payload.partnerId, payload.code, payload.branchId);
      } catch (err: any) {
        captureServerError(err, { stage: "partnerPortal.summary" });
        throw err;
      }
    }),

  inbox: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input, ctx }) => {
      await assertRateLimit(`token:partnerPortal.inbox:${getClientIp(ctx.req)}`, { maxRequests: 30, windowMs: 60 * 1000 });
      const payload = await verifyPartnerPortalToken(input.token);
      if (!payload) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "링크가 만료되었습니다. 담당자에게 새 링크를 요청하세요" });
      }
      try {
        return await getPartnerPortalInbox(payload.code);
      } catch (err: any) {
        captureServerError(err, { stage: "partnerPortal.inbox" });
        throw err;
      }
    }),

  reviewStatus: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input, ctx }) => {
      await assertRateLimit(`token:partnerPortal.reviewStatus:${getClientIp(ctx.req)}`, { maxRequests: 30, windowMs: 60 * 1000 });
      const payload = await verifyPartnerPortalToken(input.token);
      if (!payload) throw new TRPCError({ code: "UNAUTHORIZED", message: "링크가 만료되었습니다. 담당자에게 새 링크를 요청하세요" });
      try {
        return await getPartnerReviewPublic(payload.partnerId);
      } catch (err: any) {
        captureServerError(err, { stage: "partnerPortal.reviewStatus" });
        throw err;
      }
    }),

  uploadDoc: publicProcedure
    .use(flagGuard("partner_doc_upload"))
    .input(
      z.object({
        token: z.string(),
        docType: z.enum(["id_card", "bank_book", "tax_registration"]),
        fileName: z.string().min(1).max(120).regex(/^[\w.-]{1,120}$/),
        base64: z.string().min(1).max(1_400_000),
        mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "application/pdf"]),
      })
    )
    .mutation(async ({ input }) => {
      const payload = await verifyPartnerPortalToken(input.token);
      if (!payload) throw new TRPCError({ code: "UNAUTHORIZED", message: "링크가 만료되었습니다. 담당자에게 새 링크를 요청하세요" });
      const rateRes = await checkRateGuardLimit(`partner_doc:${payload.partnerId}`, 5, 86400_000);
      if (!rateRes.allowed) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "일일 서류 업로드 한도(5건)를 초과했습니다." });
      let validated;
      try {
        validated = validateUploadFile({
          base64: input.base64,
          declaredMime: input.mimeType,
          fileName: input.fileName,
          allowedMimes: ["image/jpeg", "image/png", "image/webp", "application/pdf"],
        });
      } catch (err: any) {
        throw new TRPCError({ code: "BAD_REQUEST", message: err?.message || "서류 파일 검증 실패" });
      }
      let upload;
      try {
        upload = await privatePut(`partner-docs/${payload.partnerId}/${validated.safeFileName}`, validated.buffer, validated.detectedMime);
      } catch (err: any) {
        captureServerError(err, { stage: "partnerPortal.uploadDoc.storage", partnerId: payload.partnerId });
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "서류 저장소 준비 중입니다. 담당자에게 문의해 주세요." });
      }
      const docId = await savePartnerDoc({
        partnerId: payload.partnerId, docType: input.docType,
        fileName: validated.safeFileName, fileUrl: "", fileKey: upload.key,
      });
      return { docId, success: true, fileName: validated.safeFileName };
    }),

  docs: publicProcedure.use(flagGuard("partner_doc_upload")).input(z.object({ token: z.string() })).query(async ({ input, ctx }) => {
    await assertRateLimit(`token:partnerPortal.docs:${getClientIp(ctx.req)}`, { maxRequests: 30, windowMs: 60 * 1000 });
    const payload = await verifyPartnerPortalToken(input.token);
    if (!payload) throw new TRPCError({ code: "UNAUTHORIZED", message: "링크가 만료되었습니다. 담당자에게 새 링크를 요청하세요" });
    const docs = await getPartnerDocs(payload.partnerId);
    return signPartnerDocs(docs, payload.partnerId);
  }),

  getBankAccount: publicProcedure.input(z.object({ token: z.string() })).query(async ({ input, ctx }) => {
    await assertRateLimit(`token:partnerPortal.getBankAccount:${getClientIp(ctx.req)}`, { maxRequests: 30, windowMs: 60 * 1000 });
    const payload = await verifyPartnerPortalToken(input.token);
    if (!payload) throw new TRPCError({ code: "UNAUTHORIZED", message: "링크가 만료되었습니다. 담당자에게 새 링크를 요청하세요" });
    return getPartnerBankAccountMasked(payload.partnerId);
  }),

  saveBankAccount: publicProcedure
    .input(z.object({
      token: z.string(), bankName: z.enum(SUPPORTED_BANKS),
      accountHolder: z.string().min(2).max(20), accountNumber: z.string().min(8).max(25).regex(/^[0-9-]+$/),
    }))
    .mutation(async ({ input, ctx }) => {
      const payload = await verifyPartnerPortalToken(input.token);
      if (!payload) throw new TRPCError({ code: "UNAUTHORIZED", message: "링크가 만료되었습니다. 담당자에게 새 링크를 요청하세요" });
      const clientIp = ctx.req?.ip || (ctx.req?.headers && (ctx.req.headers["x-forwarded-for"] as string)) || "unknown";
      const rateRes = await checkRateGuardLimit(`partner_bank:${payload.partnerId}`, 5, 3600_000);
      if (!rateRes.allowed) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "계좌 등록 시도 한도(시간당 5회)를 초과했습니다." });
      const result = await savePartnerBankAccount(payload.partnerId, input.bankName, input.accountNumber, input.accountHolder);
      const last4 = input.accountNumber.replace(/\D/g, "").slice(-4);
      await createAuditLog({
        actorId: payload.partnerId, actorEmail: null, action: "partner_portal.save_bank_account",
        entityType: "partner", entityId: payload.partnerId,
        afterJson: { bankName: input.bankName, accountHolder: input.accountHolder, last4, ip: String(clientIp) },
      });
      return result;
    }),
});
