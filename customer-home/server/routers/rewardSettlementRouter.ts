import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, managerProcedure, presidentProcedure } from "../_core/trpc.js";
import { createAuditLog } from "../db.js";
import { flagGuard } from "../_core/flagGuard.js";
import { firestore } from "../_core/firestore.js";
import { resolveBranchScope, assertLeadAccessById } from "../leadAccessHelpers.js";
import { setPartnerPaid, cancelConfirmedReward } from "../db/rewardPayout.js";
import { listAdjustments, resolveAdjustment } from "../db/rewardAdjustments.js";
import { partnerRewardHistory, monthRewardSummary } from "../db/rewardHistory.js";

const payoutGuard = flagGuard("payout_settlement");

export const rewardSettlementRouter = router({
  setPartnerPaid: presidentProcedure
    .use(payoutGuard)
    .input(z.object({
      yearMonth: z.string().regex(/^\d{4}-\d{2}$/),
      partnerId: z.string(),
      paid: z.boolean(),
      reason: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const res = await setPartnerPaid({
        yearMonth: input.yearMonth,
        partnerCode: input.partnerId,
        paid: input.paid,
        actorId: ctx.user.openId,
        reason: input.reason,
      });
      await createAuditLog({
        action: input.paid ? "settlement.partner_paid" : "settlement.partner_unpaid",
        actorId: ctx.user.openId,
        actorEmail: ctx.user?.email ?? null,
        entityType: "settlement",
        entityId: `${input.yearMonth}_${input.partnerId}`,
        afterJson: { partnerId: input.partnerId, status: res.status, monthStatus: res.monthStatus },
      });
      return res;
    }),

  cancelConfirmed: managerProcedure
    .input(z.object({
      consultationId: z.string(),
      reason: z.string(),
    }))
    .mutation(async ({ ctx, input }) => {
      await assertLeadAccessById(input.consultationId, ctx.user);
      const res = await cancelConfirmedReward({
        consultationId: input.consultationId,
        actorId: ctx.user.openId,
        reason: input.reason,
      });
      await createAuditLog({
        action: "reward.cancel_confirmed",
        actorId: ctx.user.openId,
        actorEmail: ctx.user?.email ?? null,
        entityType: "consultation",
        entityId: input.consultationId,
        afterJson: res,
      });
      return res;
    }),

  listAdjustments: presidentProcedure
    .input(z.object({
      status: z.enum(["candidate", "approved", "applied", "waived"]),
    }))
    .query(async ({ input }) => {
      return listAdjustments(input.status);
    }),

  resolveAdjustment: presidentProcedure
    .input(z.object({
      consultationId: z.string(),
      action: z.enum(["apply", "waive"]),
      applyMonth: z.string().regex(/^\d{4}-\d{2}$/).optional(),
      reason: z.string(),
    }))
    .mutation(async ({ ctx, input }) => {
      const res = await resolveAdjustment({
        consultationId: input.consultationId,
        action: input.action,
        applyMonth: input.applyMonth,
        actorId: ctx.user.openId,
        reason: input.reason,
      });
      await createAuditLog({
        action: input.action === "apply" ? "reward.adjustment_apply" : "reward.adjustment_waive",
        actorId: ctx.user.openId,
        actorEmail: ctx.user?.email ?? null,
        entityType: "consultation",
        entityId: input.consultationId,
        afterJson: { action: input.action, applyMonth: input.applyMonth, status: res },
      });
      return { success: true, status: res };
    }),

  partnerHistory: managerProcedure
    .input(z.object({
      partnerId: z.string(),
      months: z.array(z.string().regex(/^\d{4}-\d{2}$/)).min(1).max(12),
    }))
    .query(async ({ input, ctx }) => {
      const scope = resolveBranchScope(ctx.user);
      const directSnap = await firestore.collection("referralCodes").doc(input.partnerId).get();
      let partnerBranchId: string | null = null;
      if (directSnap.exists) {
        partnerBranchId = directSnap.data()?.branchId ?? null;
      } else {
        const qSnap = await firestore.collection("referralCodes").where("code", "==", input.partnerId).limit(1).get();
        if (!qSnap.empty) {
          partnerBranchId = qSnap.docs[0].data()?.branchId ?? null;
        }
      }
      if (scope.kind === "only" && partnerBranchId !== scope.branchId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "다른 지점 회원의 실적은 조회할 수 없습니다." });
      }
      return partnerRewardHistory(input.partnerId, input.months);
    }),

  monthSummary: managerProcedure
    .input(z.object({
      yearMonth: z.string().regex(/^\d{4}-\d{2}$/),
    }))
    .query(async ({ input, ctx }) => {
      const scope = resolveBranchScope(ctx.user);
      const branchId = scope.kind === "only" ? scope.branchId : undefined;
      return monthRewardSummary(input.yearMonth, branchId);
    }),
});
