import { z } from "zod";
import { router, managerProcedure, presidentProcedure, agentProcedure } from "../_core/trpc.js";
import { createAuditLog } from "../db.js";
import { closeMonth, confirmSettlement, markPaid, getMonthlySettlement, listPartnerSettlementsForMonth } from "../db/partnerSettlements.js";
import { listAttributionDisputes, resolveAttributionDispute, listReferralUsages, listReferralCodes, updatePartnerCowaySellerCode } from "../db/partnerReferrals.js";
import { getCommissionTiers, getCommissionTable, updateCommissionTiers } from "../db/partnerSettings.js";
import { commissionTableSchema } from "../../shared/commissionTiers.js";
import { matchHqSettlement, saveHqSettlementRows, listHqSettlementRows, type OurReferralRecord } from "../db/hqSettlement.js";
import { type SettlementStatus } from "../../shared/settlementStatus.js";
import { ymdKst } from "../../shared/kst.js";

export const partnerSettlementRouter = router({
  listForMonth: managerProcedure
    .input(z.object({ yearMonth: z.string() }))
    .query(async ({ input }) => {
      const [items, monthly] = await Promise.all([
        listPartnerSettlementsForMonth(input.yearMonth),
        getMonthlySettlement(input.yearMonth),
      ]);
      return {
        items,
        status: (monthly?.status || "open") as SettlementStatus,
        monthly,
      };
    }),

  getMonthly: managerProcedure
    .input(z.object({ yearMonth: z.string() }))
    .query(async ({ input }) => getMonthlySettlement(input.yearMonth)),

  close: presidentProcedure
    .input(z.object({ yearMonth: z.string(), grossAmount: z.number().optional(), totalContracts: z.number().optional() }))
    .mutation(async ({ ctx, input }) => {
      const res = await closeMonth(input.yearMonth, ctx.user.openId, { grossAmount: input.grossAmount, totalContracts: input.totalContracts });
      await createAuditLog({
        action: "settlement.close", actorId: ctx.user.openId, actorEmail: ctx.user?.email ?? null,
        entityType: "settlement", entityId: input.yearMonth,
        afterJson: { yearMonth: input.yearMonth, grossAmount: input.grossAmount, totalContracts: input.totalContracts },
      });
      return res;
    }),

  confirm: presidentProcedure
    .input(z.object({ yearMonth: z.string(), hqAmount: z.number().optional(), estimated: z.number().optional(), partnerId: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      await confirmSettlement(input.yearMonth, ctx.user.openId, undefined, { hqAmount: input.hqAmount, estimated: input.estimated, partnerId: input.partnerId });
      await createAuditLog({
        action: "settlement.confirm", actorId: ctx.user.openId, actorEmail: ctx.user?.email ?? null,
        entityType: "settlement", entityId: input.yearMonth, afterJson: { status: "confirmed", ...input },
      });
      return { success: true };
    }),

  markPaid: presidentProcedure
    .input(z.object({ yearMonth: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await markPaid(input.yearMonth, ctx.user.openId);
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

  /** 화면 표에 그대로 쓰는 단가표. 갈래별 구간을 낮은 건수부터 준다. */
  commissionTable: managerProcedure.query(async () => getCommissionTable()),

  /**
   * 단가표 저장.
   * 예전 입력 스키마는 perUnitKrw를 걸러내서, 정작 지급에 쓰이는 금액을
   * 관리자 API로는 저장할 수 없었다(2026-09-08 수정).
   */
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
    .input(z.object({ yearMonth: z.string(), hqAmount: z.number().optional(), estimated: z.number().optional() }))
    .mutation(async ({ ctx, input }) => {
      await confirmSettlement(input.yearMonth, ctx.user.openId, undefined, { hqAmount: input.hqAmount, estimated: input.estimated });
      await createAuditLog({
        action: "settlement.confirm_hq", actorId: ctx.user.openId, actorEmail: ctx.user?.email ?? null,
        entityType: "settlement", entityId: input.yearMonth, afterJson: input,
      });
      return { success: true };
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

  listHq: managerProcedure
    .input(z.object({ yearMonth: z.string() }))
    .query(async ({ input }) => listHqSettlementRows(input.yearMonth)),
});
