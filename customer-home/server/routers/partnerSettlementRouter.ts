import { z } from "zod";
import { router, managerProcedure, presidentProcedure, agentProcedure } from "../_core/trpc.js";
import {
  closeMonth,
  confirmSettlement,
  markPaid,
  getMonthlySettlement,
} from "../db/partnerSettlements.js";
import {
  listAttributionDisputes,
  resolveAttributionDispute,
} from "../db/partnerReferrals.js";
import { getCommissionTiers, updateCommissionTiers } from "../db/partnerSettings.js";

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
      return closeMonth(input.yearMonth, ctx.user.openId, {
        grossAmount: input.grossAmount,
        totalContracts: input.totalContracts,
      });
    }),

  confirm: managerProcedure
    .input(z.object({ yearMonth: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await confirmSettlement(input.yearMonth, ctx.user.openId);
      return { success: true };
    }),

  markPaid: presidentProcedure
    .input(z.object({ yearMonth: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await markPaid(input.yearMonth, ctx.user.openId);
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
    .mutation(async ({ input }) => {
      await updateCommissionTiers(input);
      return { success: true };
    }),
});
