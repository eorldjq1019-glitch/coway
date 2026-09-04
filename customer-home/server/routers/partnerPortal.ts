import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, managerProcedure, firebaseAuthedProcedure } from "../_core/trpc.js";
import {
  generatePartnerPortalToken,
  verifyPartnerPortalToken,
  getPartnerPortalSummary,
  getPartnerPortalInbox,
} from "../db/partnerPortal.js";
import { savePartnerDoc, getPartnerDocs } from "../db/partnerDocs.js";
import {
  savePartnerBankAccount,
  getPartnerBankAccountMasked,
  SUPPORTED_BANKS,
} from "../db/partnerBankAccounts.js";
import { createAuditLog } from "../db.js";
import { captureServerError } from "../_core/monitoring.js";
import { storagePut } from "../storage.js";
import { detectFileSignature, validateUploadFile } from "../../shared/fileSignature.js";

const bankLimits = new Map<string, number[]>();
function checkBankLimit(k: string): boolean {
  const now = Date.now(), ts = (bankLimits.get(k) || []).filter(t => now - t < 3600_000);
  if (ts.length >= 5) return false;
  ts.push(now); bankLimits.set(k, ts); return true;
}
const docLimits = new Map<string, number[]>();
function checkDocLimit(k: string): boolean {
  const now = Date.now(), ts = (docLimits.get(k) || []).filter(t => now - t < 86400_000);
  if (ts.length >= 5) return false;
  ts.push(now); docLimits.set(k, ts); return true;
}

export const partnerPortalRouter = router({
  myProfile: firebaseAuthedProcedure.query(async ({ ctx }) => ({
    openId: ctx.user.openId,
    referralCode: (ctx.user as any).referralCode || ctx.user.openId,
    status: (ctx.user as any).status || "active",
    role: ctx.user.role,
    branchId: ctx.user.branchId || "main",
  })),

  myReferralCode: firebaseAuthedProcedure.query(async ({ ctx }) => ({
    code: (ctx.user as any).referralCode || ctx.user.openId,
    shareUrl: `https://coway.live/?rc=${encodeURIComponent((ctx.user as any).referralCode || ctx.user.openId)}`,
  })),

  issueToken: managerProcedure
    .input(z.object({ partnerId: z.string(), branchId: z.string().default("main"), code: z.string() }))
    .mutation(async ({ input, ctx }) => {
      const token = generatePartnerPortalToken({ partnerId: input.partnerId, branchId: input.branchId, code: input.code });
      const actorId = ctx.user?.openId ?? "manager";
      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: "partner_portal.issue_token",
        entityType: "partner",
        entityId: input.partnerId,
        afterJson: { branchId: input.branchId, code: input.code, expiresInDays: 30 },
      });
      return { token, expiresInDays: 30 };
    }),

  summary: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const payload = verifyPartnerPortalToken(input.token);
      if (!payload) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "링크가 만료되었습니다. 담당자에게 새 링크를 요청하세요" });
      }
      try {
        return await getPartnerPortalSummary(payload.partnerId, payload.code, payload.branchId);
      } catch (err: any) {
        captureServerError(err, { stage: "partnerPortal.summary" });
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "포털 요약 조회 실패", cause: err });
      }
    }),

  inbox: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const payload = verifyPartnerPortalToken(input.token);
      if (!payload) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "링크가 만료되었습니다. 담당자에게 새 링크를 요청하세요" });
      }
      try {
        return await getPartnerPortalInbox(payload.code);
      } catch (err: any) {
        captureServerError(err, { stage: "partnerPortal.inbox" });
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "인박스 조회 실패", cause: err });
      }
    }),

  uploadDoc: publicProcedure
    .input(
      z.object({
        token: z.string(),
        docType: z.enum(["id_card", "bank_book", "tax_registration"]),
        fileName: z.string().min(1).max(120).regex(/^[\w.-]{1,120}$/),
        base64: z.string().min(1).max(1_400_000),
        mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "application/pdf"]),
        fileUrl: z.string().optional(),
      })
    )
    .mutation(async ({ input }) => {
      const payload = verifyPartnerPortalToken(input.token);
      if (!payload) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "링크가 만료되었습니다. 담당자에게 새 링크를 요청하세요" });
      }
      if (!checkDocLimit(payload.partnerId)) {
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "일일 서류 업로드 한도(5건)를 초과했습니다." });
      }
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
      const upload = await storagePut(
        `partner-docs/${payload.partnerId}/${validated.safeFileName}`,
        validated.buffer,
        validated.detectedMime
      );
      const docId = await savePartnerDoc({
        partnerId: payload.partnerId,
        docType: input.docType,
        fileName: validated.safeFileName,
        fileUrl: upload.url || input.fileUrl || "",
      });
      return { docId, success: true, fileUrl: upload.url, fileName: validated.safeFileName };
    }),

  docs: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const payload = verifyPartnerPortalToken(input.token);
      if (!payload) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "링크가 만료되었습니다. 담당자에게 새 링크를 요청하세요" });
      }
      return getPartnerDocs(payload.partnerId);
    }),

  getBankAccount: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const payload = verifyPartnerPortalToken(input.token);
      if (!payload) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "링크가 만료되었습니다. 담당자에게 새 링크를 요청하세요" });
      }
      return getPartnerBankAccountMasked(payload.partnerId);
    }),

  saveBankAccount: publicProcedure
    .input(
      z.object({
        token: z.string(),
        bankName: z.enum(SUPPORTED_BANKS),
        accountHolder: z.string().min(2).max(20),
        accountNumber: z.string().min(8).max(25).regex(/^[0-9-]+$/),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const payload = verifyPartnerPortalToken(input.token);
      if (!payload) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "링크가 만료되었습니다. 담당자에게 새 링크를 요청하세요" });
      }
      const clientIp = ctx.req?.ip || (ctx.req?.headers && (ctx.req.headers["x-forwarded-for"] as string)) || "unknown";
      if (!checkBankLimit(`bank:${payload.partnerId}:${clientIp}`)) {
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "계좌 등록 시도 한도(시간당 5회)를 초과했습니다." });
      }
      const result = await savePartnerBankAccount(
        payload.partnerId,
        input.bankName,
        input.accountNumber,
        input.accountHolder
      );
      const last4 = input.accountNumber.replace(/\D/g, "").slice(-4);
      await createAuditLog({
        actorId: payload.partnerId,
        actorEmail: null,
        action: "partner_portal.save_bank_account",
        entityType: "partner",
        entityId: payload.partnerId,
        afterJson: { bankName: input.bankName, accountHolder: input.accountHolder, last4, ip: String(clientIp) },
      });
      return result;
    }),
});
