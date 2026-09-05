import { z } from "zod";
import { router, managerProcedure, presidentProcedure, agentProcedure } from "../_core/trpc.js";
import { createAuditLog } from "../db.js";
import {
  closeMonth,
  confirmSettlement,
  markPaid,
  getMonthlySettlement,
} from "../db/partnerSettlements.js";
import {
  listAttributionDisputes,
  resolveAttributionDispute,
  listReferralUsages,
} from "../db/partnerReferrals.js";
import { getCommissionTiers, updateCommissionTiers } from "../db/partnerSettings.js";
import {
  matchHqSettlement,
  saveHqSettlementRows,
  listHqSettlementRows,
  type OurReferralRecord,
} from "../db/hqSettlement.js";
import { ymdKst } from "../../shared/kst.js";

export const partnerSettlementRouter = router({
  getMonthly: managerProcedure
    .input(z.object({ yearMonth: z.string() }))
    .query(async ({ input }) => {
      return getMonthlySettlement(input.yearMonth);
    }),

  close: managerProcedure
    .input(
      z.object({
        yearMonth: z.string(),
        grossAmount: z.number().optional(),
        totalContracts: z.number().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const res = await closeMonth(input.yearMonth, ctx.user.openId, {
        grossAmount: input.grossAmount,
        totalContracts: input.totalContracts,
      });
      await createAuditLog({
        action: "settlement.close",
        actorId: ctx.user.openId,
        actorEmail: ctx.user?.email ?? null,
        entityType: "settlement",
        entityId: input.yearMonth,
        afterJson: { yearMonth: input.yearMonth, grossAmount: input.grossAmount, totalContracts: input.totalContracts },
      });
      return res;
    }),

  confirm: managerProcedure
    .input(z.object({ yearMonth: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await confirmSettlement(input.yearMonth, ctx.user.openId);
      await createAuditLog({
        action: "settlement.confirm",
        actorId: ctx.user.openId,
        actorEmail: ctx.user?.email ?? null,
        entityType: "settlement",
        entityId: input.yearMonth,
        afterJson: { yearMonth: input.yearMonth, status: "confirmed" },
      });
      return { success: true };
    }),

  markPaid: presidentProcedure
    .input(z.object({ yearMonth: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await markPaid(input.yearMonth, ctx.user.openId);
      await createAuditLog({
        action: "settlement.mark_paid",
        actorId: ctx.user.openId,
        actorEmail: ctx.user?.email ?? null,
        entityType: "settlement",
        entityId: input.yearMonth,
        afterJson: { yearMonth: input.yearMonth, status: "paid" },
      });
      return { success: true };
    }),

  listDisputes: agentProcedure.query(async () => {
    return listAttributionDisputes();
  }),

  resolveDispute: managerProcedure
    .input(
      z.object({
        disputeId: z.string(),
        resolvedCode: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await resolveAttributionDispute(input.disputeId, input.resolvedCode, ctx.user.openId);
      await createAuditLog({
        action: "settlement.resolve_dispute",
        actorId: ctx.user.openId,
        actorEmail: ctx.user?.email ?? null,
        entityType: "attribution_dispute",
        entityId: input.disputeId,
        afterJson: { disputeId: input.disputeId, resolvedCode: input.resolvedCode },
      });
      return { success: true };
    }),

  tiers: managerProcedure.query(async () => {
    return getCommissionTiers();
  }),

  updateTiers: presidentProcedure
    .input(
      z.array(
        z.object({
          name: z.string(),
          rate: z.number(),
          minLeads: z.number(),
        })
      )
    )
    .mutation(async ({ ctx, input }) => {
      await updateCommissionTiers(input);
      await createAuditLog({
        action: "settlement.update_tiers",
        actorId: ctx.user?.openId ?? "admin",
        actorEmail: ctx.user?.email ?? null,
        entityType: "commission_tiers",
        entityId: "tiers",
        afterJson: { tiers: input },
      });
      return { success: true };
    }),

  matchHq: managerProcedure
    .input(
      z.object({
        yearMonth: z.string(),
        rows: z.array(
          z.object({
            id: z.string(),
            sellerCode: z.string(),
            orderDate: z.string(),
            modelName: z.string().optional(),
            status: z.string().optional(),
            settlementAmount: z.number(),
          })
        ),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await saveHqSettlementRows(input.yearMonth, input.rows);
      const usages = await listReferralUsages();
      const ourRows: OurReferralRecord[] = usages.map((u) => ({
        id: u.id,
        sellerCode: u.referralCode,
        orderDate: u.createdAt ? ymdKst(u.createdAt) : "",
        customerName: u.customerName,
        estimatedAmount: u.monthlyTotal,
        referralCode: u.referralCode,
      }));
      const result = matchHqSettlement(input.rows, ourRows);
      await createAuditLog({
        action: "settlement.match_hq",
        actorId: ctx.user.openId,
        actorEmail: ctx.user?.email ?? null,
        entityType: "settlement",
        entityId: input.yearMonth,
        afterJson: { matchedCount: result.matched.length, onlyHqCount: result.onlyHq.length, onlyOursCount: result.onlyOurs.length },
      });
      return result;
    }),

  listHq: managerProcedure
    .input(z.object({ yearMonth: z.string() }))
    .query(async ({ input }) => {
      return listHqSettlementRows(input.yearMonth);
    }),
});
