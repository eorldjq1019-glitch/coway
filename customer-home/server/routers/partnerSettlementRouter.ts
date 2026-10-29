import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, managerProcedure, presidentProcedure } from "../_core/trpc.js";
import { createAuditLog } from "../db.js";
import { auditOnce } from "../db/settlementAudit.js";
import { firestore } from "../_core/firestore.js";

import { getMonthlySettlement } from "../db/partnerSettlements.js";
import { closeMonthRewards, confirmPartnerRewards, confirmMonthRewards } from "../db/rewardSettlement.js";
import { payAllRemaining } from "../db/rewardPayout.js";
import { listBoardRows } from "../db/rewardHistory.js";
import { listAttributionDisputes, resolveAttributionDispute, updatePartnerCowaySellerCode } from "../db/partnerReferrals.js";
import { getCommissionTiers, getCommissionTable, updateCommissionTiers } from "../db/partnerSettings.js";
import { commissionTableSchema } from "../../shared/commissionTiers.js";
import { listHqSettlementRows } from "../db/hqSettlement.js";
import { runHqReconciliation, matchHqInputSchema, confirmHqInputSchema, getHqReconciliation } from "../db/hqReconcile.js";
import { type SettlementStatus } from "../../shared/settlementStatus.js";
import { resolveBranchScope } from "../leadAccessHelpers.js";

const YM = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

export const partnerSettlementRouter = router({
  listForMonth: managerProcedure
    .input(z.object({ yearMonth: YM }))
    .query(async ({ input, ctx }) => {
      const scope = resolveBranchScope(ctx.user);
      const branchId = scope.kind === "only" ? scope.branchId : undefined;
      const [items, monthly] = await Promise.all([
        listBoardRows(input.yearMonth, branchId).then((r) => r.items),
        getMonthlySettlement(input.yearMonth),
      ]);
      return {
        items,
        status: (monthly?.status || "open") as SettlementStatus,
        monthly: scope.kind === "only" ? null : monthly,
      };
    }),

  getMonthly: managerProcedure
    .input(z.object({ yearMonth: YM }))
    .query(async ({ input, ctx }) => {
      const scope = resolveBranchScope(ctx.user);
      if (scope.kind === "only") {
        throw new TRPCError({ code: "FORBIDDEN", message: "지점 관리자는 전체 월간 정산을 조회할 수 없습니다." });
      }
      return getMonthlySettlement(input.yearMonth);
    }),

  close: presidentProcedure
    .input(z.object({ yearMonth: YM, idempotencyKey: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const res = await closeMonthRewards(input.yearMonth, ctx.user.openId, input.idempotencyKey);
      const auditId = `settle_close_${input.yearMonth}_all_${input.idempotencyKey ?? "closed"}`;
      await auditOnce(auditId, {
        action: "settlement.close", actorId: ctx.user.openId, actorEmail: ctx.user?.email ?? null,
        entityType: "settlement", entityId: input.yearMonth, afterJson: { yearMonth: input.yearMonth, status: "closed" },
      });
      return res;
    }),

  confirm: presidentProcedure
    .input(z.object({ yearMonth: YM, partnerId: z.string().optional(), idempotencyKey: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const result: any = input.partnerId ? await confirmPartnerRewards(input.yearMonth, input.partnerId, ctx.user.openId, input.idempotencyKey) : await confirmMonthRewards(input.yearMonth, ctx.user.openId, input.idempotencyKey);
      if (!result?.isIdempotent) {
        const auditId = `settle_confirm_${input.yearMonth}_${input.partnerId ?? "all"}_${input.idempotencyKey ?? "confirmed"}`;
        await auditOnce(auditId, {
          action: "settlement.confirm", actorId: ctx.user.openId, actorEmail: ctx.user?.email ?? null,
          entityType: "settlement", entityId: input.yearMonth, afterJson: { status: "confirmed", partnerId: input.partnerId },
        });
      }
      let snap = result?.snapshot;
      if (snap && "accountNumber" in snap) { const { accountNumber: _a, ...rest } = snap; snap = rest; }
      return { success: true, ...(snap ? { snapshot: snap } : {}) };
    }),

  markPaid: presidentProcedure
    .input(z.object({ yearMonth: YM, idempotencyKey: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const r = await payAllRemaining({ yearMonth: input.yearMonth, actorId: ctx.user.openId });
      if (r.paidCount > 0) {
        const auditId = `settle_markPaid_${input.yearMonth}_${r.paidCount}_${input.idempotencyKey ?? "nokey"}`;
        await auditOnce(auditId, {
          action: "settlement.mark_paid", actorId: ctx.user.openId, actorEmail: ctx.user?.email ?? null,
          entityType: "settlement", entityId: input.yearMonth,
          afterJson: { yearMonth: input.yearMonth, status: "paid", paidCount: r.paidCount, failedCount: r.failed.length },
        });
      }
      return { success: r.failed.length === 0, paidCount: r.paidCount, failed: r.failed };
    }),

  listDisputes: presidentProcedure.query(async () => listAttributionDisputes()),

  resolveDispute: presidentProcedure
    .input(z.object({ disputeId: z.string(), resolvedCode: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await resolveAttributionDispute(input.disputeId, input.resolvedCode, ctx.user.openId);
      return { success: true };
    }),

  tiers: managerProcedure.query(async () => getCommissionTiers()),

  commissionTable: managerProcedure.query(async () => getCommissionTable()),

  updateCommissionTable: presidentProcedure
    .input(commissionTableSchema)
    .mutation(async ({ ctx, input }) => {
      await updateCommissionTiers(input);
      await createAuditLog({
        action: "settlement.update_commission_table", actorId: ctx.user?.openId ?? "admin", actorEmail: ctx.user?.email ?? null,
        entityType: "commission_tiers", entityId: "tiers", afterJson: { table: input },
      });
      return { success: true };
    }),

  updateTiers: presidentProcedure
    .input(z.array(z.object({ name: z.string(), rate: z.number(), minLeads: z.number(), perUnitKrw: z.number().int().min(0) })))
    .mutation(async ({ ctx, input }) => {
      await updateCommissionTiers(input);
      await createAuditLog({
        action: "settlement.update_tiers", actorId: ctx.user?.openId ?? "admin", actorEmail: ctx.user?.email ?? null,
        entityType: "commission_tiers", entityId: "tiers", afterJson: { tiers: input },
      });
      return { success: true };
    }),

  matchHq: presidentProcedure
    .input(matchHqInputSchema)
    .mutation(async ({ ctx, input }) => {
      return runHqReconciliation({
        yearMonth: input.yearMonth,
        rows: input.rows,
        actorId: ctx.user.openId,
        actorEmail: ctx.user?.email ?? null,
      });
    }),

  confirmHq: presidentProcedure
    .input(confirmHqInputSchema)
    .mutation(async ({ ctx, input }) => {
      const reconSnap = await firestore.collection("hqReconciliations").doc(input.yearMonth).get();
      if (!reconSnap.exists) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "이 달의 본사 대사를 먼저 실행하세요.",
        });
      }
      const reconData = reconSnap.data();
      const onlyHq = reconData?.onlyHqCount ?? 0;
      const onlyOurs = reconData?.onlyOursCount ?? 0;
      if (onlyHq + onlyOurs > 0 && input.acknowledgeMismatch !== true) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: `본사에만 ${onlyHq}건, 우리에만 ${onlyOurs}건이 일치하지 않습니다. 확인 후 다시 확정하세요.`,
        });
      }
      const result: any = await confirmMonthRewards(input.yearMonth, ctx.user.openId, input.idempotencyKey);
      const auditId = `settle_confirm_hq_${input.yearMonth}_${input.idempotencyKey}`;
      await auditOnce(auditId, {
        action: "settlement.confirm_hq",
        actorId: ctx.user.openId,
        actorEmail: ctx.user?.email ?? null,
        entityType: "settlement",
        entityId: input.yearMonth,
        afterJson: {
          yearMonth: input.yearMonth,
          status: "confirmed",
          onlyHqCount: onlyHq,
          onlyOursCount: onlyOurs,
          unmappedCount: reconData?.unmappedCount ?? 0,
          ...(onlyHq + onlyOurs > 0 ? { acknowledgedMismatch: { onlyHq, onlyOurs } } : {}),
        },
      });
      let snap = result?.snapshot;
      if (snap && "accountNumber" in snap) {
        const { accountNumber: _a, ...rest } = snap;
        snap = rest;
      }
      return { success: true, ...(snap ? { snapshot: snap } : {}) };
    }),

  updatePartnerCowaySellerCode: presidentProcedure
    .input(z.object({ code: z.string(), cowaySellerCode: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await updatePartnerCowaySellerCode(input.code, input.cowaySellerCode);
      await createAuditLog({
        action: "partner.update_coway_seller_code", actorId: ctx.user.openId, actorEmail: ctx.user?.email ?? null,
        entityType: "referral_code", entityId: input.code, afterJson: input,
      });
      return { success: true };
    }),

  listHq: presidentProcedure.input(z.object({ yearMonth: z.string() })).query(async ({ input }) => listHqSettlementRows(input.yearMonth)),

  hqReconciliation: presidentProcedure.input(z.object({ yearMonth: YM })).query(async ({ input }) => getHqReconciliation(input.yearMonth)),
});
