import { z } from "zod";
import { router, firebaseAgentProcedure, managerProcedure } from "../_core/trpc.js";
import { listProductInventories, listDispatchSchedules } from "../db/inventoryScm.js";

export const inventoryScmRouter = router({
  listInventories: firebaseAgentProcedure.query(async () => {
    return listProductInventories();
  }),

  listDispatches: firebaseAgentProcedure.query(async () => {
    return listDispatchSchedules();
  }),

  requestReorder: managerProcedure
    .input(
      z.object({
        productId: z.string(),
        quantity: z.number().int().min(1),
      })
    )
    .mutation(async ({ input }) => {
      return {
        success: true,
        message: `${input.productId} 제품 ${input.quantity}대 본사 긴급 입고 요청이 완료되었습니다.`,
      };
    }),
});
