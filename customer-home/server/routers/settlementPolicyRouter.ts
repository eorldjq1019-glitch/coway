import { z } from "zod";
import { router, presidentProcedure, developerProcedure } from "../_core/trpc.js";
import {
  PRODUCT_CATEGORY_START_ENABLED,
  getSettlementPolicyState,
  getSettlementPolicyHistory,
  appendSettlementPolicyVersion,
} from "../db/settlementPolicy.js";

export const settlementPolicyRouter = router({
  state: presidentProcedure.query(async () => {
    const policyState = await getSettlementPolicyState();
    return {
      ...policyState,
      productCategoryEnabled: PRODUCT_CATEGORY_START_ENABLED,
    };
  }),

  history: presidentProcedure.query(async () => {
    return await getSettlementPolicyHistory(20);
  }),

  setMode: developerProcedure
    .input(
      z.object({
        mode: z.enum(["product_category", "tier"]),
        reason: z.string().trim().min(5, "사유를 5자 이상 입력해 주세요"),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const actorId = ctx.user?.openId || ctx.user?.id || (ctx.user as any)?.uid || "system";
      return await appendSettlementPolicyVersion({
        mode: input.mode,
        actor: { uid: actorId, role: ctx.user?.role },
        reason: input.reason,
      });
    }),
});
