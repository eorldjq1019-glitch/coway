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
import { storagePut } from "../storage.js";
import { detectFileSignature, validateUploadFile } from "../../shared/fileSignature.js";

export const partnerPortalRouter = router({
  myProfile: firebaseAuthedProcedure.query(async ({ ctx }) => {
    return {
      openId: ctx.user.openId,
      referralCode: (ctx.user as any).referralCode || ctx.user.openId,
      status: (ctx.user as any).status || "active",
      role: ctx.user.role,
      branchId: ctx.user.branchId || "main",
    };
  }),

  myReferralCode: firebaseAuthedProcedure.query(async ({ ctx }) => {
    const code = (ctx.user as any).referralCode || ctx.user.openId;
    return {
      code,
      shareUrl: `https://coway.live/?rc=${encodeURIComponent(code)}`,
    };
  }),
  // 지점장 이상(managerProcedure)이 파트너 상세에서 30일 유효 전용 링크 발급 + 감사로그
  issueToken: managerProcedure
    .input(
      z.object({
        partnerId: z.string(),
        branchId: z.string().default("main"),
        code: z.string(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const token = generatePartnerPortalToken({
        partnerId: input.partnerId,
        branchId: input.branchId,
        code: input.code,
      });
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

  // 파트너 포털 메인 실적 요약 조회 (토큰 검증)
  summary: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const payload = verifyPartnerPortalToken(input.token);
      if (!payload) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "링크가 만료되었습니다. 담당자에게 새 링크를 요청하세요",
        });
      }
      return getPartnerPortalSummary(payload.partnerId, payload.code, payload.branchId);
    }),

  // 내 추천으로 유입된 고객 상담 리스트 (마스킹 적용)
  inbox: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const payload = verifyPartnerPortalToken(input.token);
      if (!payload) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "링크가 만료되었습니다. 담당자에게 새 링크를 요청하세요",
        });
      }
      return getPartnerPortalInbox(payload.code);
    }),

  // 정산 서류(신분증/통장 사본) 제출
  uploadDoc: publicProcedure
    .input(
      z.object({
        token: z.string(),
        docType: z.enum(["id_card", "bank_book", "tax_registration"]),
        fileName: z.string().min(1).max(120).regex(/^[\w.-]{1,120}$/),
        base64: z.string().min(1),
        mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "application/pdf"]),
        fileUrl: z.string().optional(),
      })
    )
    .mutation(async ({ input }) => {
      const payload = verifyPartnerPortalToken(input.token);
      if (!payload) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "링크가 만료되었습니다. 담당자에게 새 링크를 요청하세요",
        });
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
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: err?.message || "서류 파일 검증에 실패했습니다.",
        });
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

  // 제출된 정산 서류 목록 조회
  docs: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const payload = verifyPartnerPortalToken(input.token);
      if (!payload) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "링크가 만료되었습니다. 담당자에게 새 링크를 요청하세요",
        });
      }
      return getPartnerDocs(payload.partnerId);
    }),

  getBankAccount: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const payload = verifyPartnerPortalToken(input.token);
      if (!payload) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "링크가 만료되었습니다. 담당자에게 새 링크를 요청하세요",
        });
      }
      return getPartnerBankAccountMasked(payload.partnerId);
    }),

  saveBankAccount: publicProcedure
    .input(
      z.object({
        token: z.string(),
        bankName: z.enum(SUPPORTED_BANKS),
        accountNumber: z.string().min(8).max(25).regex(/^[0-9-]+$/),
      })
    )
    .mutation(async ({ input }) => {
      const payload = verifyPartnerPortalToken(input.token);
      if (!payload) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "링크가 만료되었습니다. 담당자에게 새 링크를 요청하세요",
        });
      }
      return savePartnerBankAccount(payload.partnerId, input.bankName, input.accountNumber);
    }),
});
