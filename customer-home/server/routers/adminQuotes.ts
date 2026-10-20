import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, agentProcedure, publicProcedure } from "../_core/trpc.js";
import { saveAdminQuote, listAdminQuotes } from "../db/adminQuotes.js";
import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS } from "../db/collections.js";
import { getConsultationRequestByPortalToken, getConsultationRequestById } from "../db/crm.js";
import { assertRateLimit } from "../rateLimit.js";
import { getClientIp } from "./securityMfa.js";
import { canAccessLead } from "../../shared/leadAccess.js";
import { leadAssigneeOf } from "../leadAccessHelpers.js";

const ManualDiscountSchema = z.object({
  kind: z.enum(["tradeIn", "rerent"]),
  monthlyAmount: z.number().int().nonnegative(),
  months: z.number().int().positive(),
  note: z.string().trim().min(1, "사유를 입력해주세요."),
});

export const adminQuotesRouter = router({
  // M42a: UI 미사용, 다음 배치에서 제거 검토
  save: agentProcedure
    .input(
      z.object({
        consultationId: z.string(),
        productId: z.string(),
        term: z.union([z.literal(36), z.literal(60), z.literal(72), z.literal(84), z.literal(108)]),
        careType: z.enum(["visit", "self"]),
        cardIssuer: z.string().optional(),
        cardTier: z.number().optional(),
        bundleCount: z.number().optional(),
        simultaneous: z.boolean().optional(),
        prepayMonths: z.union([z.literal(12), z.literal(24), z.literal(36)]).optional(),
        isBusiness: z.boolean().optional(),
        manualDiscount: ManualDiscountSchema.optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const lead = await getConsultationRequestById(input.consultationId);
      if (!lead) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
      const check = canAccessLead({
        actorRole: ctx.user.role,
        actorOpenId: ctx.user.openId,
        actorBranchId: ctx.user.branchId ?? null,
        leadBranchId: (lead as any).branchId ?? null,
        leadAssigneeId: leadAssigneeOf(lead),
      });
      if (!check.allowed) throw new TRPCError({ code: "FORBIDDEN", message: check.reason });
      return saveAdminQuote(input as any, ctx.user.openId);
    }),

  list: agentProcedure
    .input(z.object({ consultationId: z.string() }))
    .query(async ({ input, ctx }) => {
      const lead = await getConsultationRequestById(input.consultationId);
      if (!lead) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
      const check = canAccessLead({
        actorRole: ctx.user.role,
        actorOpenId: ctx.user.openId,
        actorBranchId: ctx.user.branchId ?? null,
        leadBranchId: (lead as any).branchId ?? null,
        leadAssigneeId: leadAssigneeOf(lead),
      });
      if (!check.allowed) throw new TRPCError({ code: "FORBIDDEN", message: check.reason });
      return listAdminQuotes(input.consultationId);
    }),

  getLatest: publicProcedure
    .input(z.object({ portalToken: z.string().min(24).max(48) }))
    .query(async ({ input, ctx }) => {
      await assertRateLimit(`token:adminQuotes.getLatest:${getClientIp(ctx.req)}`, { maxRequests: 30, windowMs: 60 * 1000 });
      const consultation = await getConsultationRequestByPortalToken(input.portalToken);
      if (!consultation) {
        throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없거나 만료되었습니다." });
      }
      const doc = await firestore
        .collection(CONSULTATIONS)
        .doc(String(consultation.id))
        .collection("estimates")
        .doc("latest")
        .get();
      if (!doc.exists) return null;
      const d = doc.data();
      return {
        id: doc.id,
        quoteRevision: d?.quoteRevision ?? null,
        productId: d?.productId,
        productName: d?.productName,
        modelName: d?.modelName,
        monthlyFee: d?.monthlyFee,
        finalMonthly: d?.finalMonthly,
        term: d?.term,
        careType: d?.careType,
        cardDiscount: d?.cardDiscount,
        manualDiscount: d?.manualDiscount,
        appliedAt: d?.appliedAt,
        createdAt: d?.createdAt,
      };
    }),

  getLatestByConsultationId: agentProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .query(async ({ input, ctx }) => {
      const lead = await getConsultationRequestById(input.consultationId);
      if (!lead) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
      const check = canAccessLead({
        actorRole: ctx.user.role,
        actorOpenId: ctx.user.openId,
        actorBranchId: ctx.user.branchId ?? null,
        leadBranchId: (lead as any).branchId ?? null,
        leadAssigneeId: leadAssigneeOf(lead),
      });
      if (!check.allowed) throw new TRPCError({ code: "FORBIDDEN", message: check.reason });
      const doc = await firestore
        .collection(CONSULTATIONS)
        .doc(input.consultationId)
        .collection("estimates")
        .doc("latest")
        .get();
      if (!doc.exists) return null;
      return { id: doc.id, ...doc.data() };
    }),
});
