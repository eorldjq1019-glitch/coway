import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, managerProcedure, presidentProcedure, agentProcedure } from "../_core/trpc.js";
import { createAuditLog } from "../db.js";
import { flagGuard } from "../_core/flagGuard.js";
import { closeMonth, confirmSettlement, markPaid, getMonthlySettlement, listPartnerSettlementsForMonth } from "../db/partnerSettlements.js";
import { listAttributionDisputes, resolveAttributionDispute, listReferralUsages, listReferralCodes, updatePartnerCowaySellerCode } from "../db/partnerReferrals.js";
import { getCommissionTiers, getCommissionTable, updateCommissionTiers } from "../db/partnerSettings.js";
import { commissionTableSchema } from "../../shared/commissionTiers.js";
import { matchHqSettlement, saveHqSettlementRows, listHqSettlementRows, type OurReferralRecord } from "../db/hqSettlement.js";
import { type SettlementStatus } from "../../shared/settlementStatus.js";
import { ymdKst } from "../../shared/kst.js";
import { resolveBranchScope } from "../leadAccessHelpers.js";

const payoutGuard = flagGuard("payout_settlement");

export const partnerSettlementRouter = router({
  listForMonth: managerProcedure
    .input(z.object({ yearMonth: z.string() }))
    .query(async ({ input, ctx }) => {
      const scope = resolveBranchScope(ctx.user);
      const branchId = scope.kind === "only" ? scope.branchId : undefined;
      const [items, monthly] = await Promise.all([
        listPartnerSettlementsForMonth(input.yearMonth, branchId),
        getMonthlySettlement(input.yearMonth),
      ]);
      return {
        items,
        status: (monthly?.status || "open") as SettlementStatus,
        monthly: scope.kind === "only" ? null : monthly,
      };
    }),

  getMonthly: managerProcedure
    .input(z.object({ yearMonth: z.string() }))
    .query(async ({ input, ctx }) => {
      const scope = resolveBranchScope(ctx.user);
      if (scope.kind === "only") {
        throw new TRPCError({ code: "FORBIDDEN", message: "지점 관리자는 전체 월간 정산을 조회할 수 없습니다." });
      }
      return getMonthlySettlement(input.yearMonth);
    }),

  close: presidentProcedure
    .use(payoutGuard)
    .input(z.object({ yearMonth: z.string(), idempotencyKey: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const res = await closeMonth(input.yearMonth, ctx.user.openId, undefined, input.idempotencyKey);
      await createAuditLog({
        action: "settlement.close", actorId: ctx.user.openId, actorEmail: ctx.user?.email ?? null,
        entityType: "settlement", entityId: input.yearMonth,
        afterJson: { yearMonth: input.yearMonth, status: "closed" },
      });
      return res;
    }),

  confirm: presidentProcedure
    .use(payoutGuard)
    .input(z.object({ yearMonth: z.string(), partnerId: z.string().optional(), idempotencyKey: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const result = await confirmSettlement(input.yearMonth, ctx.user.openId, input.idempotencyKey, { partnerId: input.partnerId });
      if (!result?.isIdempotent) {
        await createAuditLog({
          action: "settlement.confirm", actorId: ctx.user.openId, actorEmail: ctx.user?.email ?? null,
          entityType: "settlement", entityId: input.yearMonth, afterJson: { status: "confirmed", partnerId: input.partnerId },
        });
      }
      let snap = result?.snapshot;
      if (snap && "accountNumber" in snap) { const { accountNumber: _a, ...rest } = snap; snap = rest; }
      return { success: true, ...(snap ? { snapshot: snap } : {}) };
    }),

  markPaid: presidentProcedure
    .use(payoutGuard)
    .input(z.object({ yearMonth: z.string(), idempotencyKey: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      await markPaid(input.yearMonth, ctx.user.openId, input.idempotencyKey);
      await createAuditLog({
        action: "settlement.mark_paid", actorId: ctx.user.openId, actorEmail: ctx.user?.email ?? null,
        entityType: "settlement", entityId: input.yearMonth, afterJson: { yearMonth: input.yearMonth, status: "paid" },
      });
      return { success: true };
    }),

  listDisputes: agentProcedure.query(async () => listAttributionDisputes()),

  resolveDispute: managerProcedure
    .input(z.object({ disputeId: z.string(), resolvedCode: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await resolveAttributionDispute(input.disputeId, input.resolvedCode, ctx.user.openId);
      await createAuditLog({
        action: "settlement.resolve_dispute", actorId: ctx.user.openId, actorEmail: ctx.user?.email ?? null,
        entityType: "attribution_dispute", entityId: input.disputeId, afterJson: { disputeId: input.disputeId, resolvedCode: input.resolvedCode },
      });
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

  matchHq: managerProcedure
    .input(
      z.object({
        yearMonth: z.string(),
        rows: z.array(
          z.object({
            id: z.string(), sellerCode: z.string(), orderDate: z.string(),
            modelName: z.string().optional(), status: z.string().optional(), settlementAmount: z.number(),
          })
        ),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await saveHqSettlementRows(input.yearMonth, input.rows);
      const [usages, refCodes] = await Promise.all([listReferralUsages(), listReferralCodes()]);
      const codeMap = new Map(refCodes.map((c) => [c.code, c]));
      const ourRows: OurReferralRecord[] = [];
      const unmapped: typeof usages = [];
      for (const u of usages) {
        const partner = codeMap.get(u.referralCode);
        if (partner?.cowaySellerCode) {
          ourRows.push({
            id: u.id,
            sellerCode: partner.cowaySellerCode,
            orderDate: u.createdAt ? ymdKst(u.createdAt) : "",
            customerName: u.customerName,
            estimatedAmount: u.monthlyTotal,
            referralCode: u.referralCode,
          });
        } else {
          unmapped.push(u);
        }
      }
      const matchResult = matchHqSettlement(input.rows, ourRows);
      const result = { ...matchResult, unmapped: matchResult.unmapped, unmappedUsages: unmapped };
      await createAuditLog({
        action: "settlement.match_hq",
        actorId: ctx.user.openId,
        actorEmail: ctx.user?.email ?? null,
        entityType: "settlement",
        entityId: input.yearMonth,
        afterJson: { matchedCount: result.matched.length, onlyHqCount: result.onlyHq.length, onlyOursCount: result.onlyOurs.length, unmappedCount: result.unmapped.length },
      });
      return result;
    }),

  confirmHq: presidentProcedure
    .input(z.object({ yearMonth: z.string(), idempotencyKey: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const result = await confirmSettlement(input.yearMonth, ctx.user.openId, input.idempotencyKey);
      if (!result?.isIdempotent) {
        await createAuditLog({
          action: "settlement.confirm_hq", actorId: ctx.user.openId, actorEmail: ctx.user?.email ?? null,
          entityType: "settlement", entityId: input.yearMonth, afterJson: { yearMonth: input.yearMonth },
        });
      }
      return { success: true, ...(result?.snapshot ? { snapshot: result.snapshot } : {}) };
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

  listHq: managerProcedure.input(z.object({ yearMonth: z.string() })).query(async ({ input }) => listHqSettlementRows(input.yearMonth)),
});
