import { z } from "zod";
import { router, agentProcedure, publicProcedure } from "../_core/trpc.js";
import { saveAdminQuote, listAdminQuotes } from "../db/adminQuotes.js";
import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS } from "../db/collections.js";

const ManualDiscountSchema = z.object({
  kind: z.enum(["tradeIn", "rerent"]),
  monthlyAmount: z.number().int().nonnegative(),
  months: z.number().int().positive(),
  note: z.string().trim().min(1, "사유를 입력해주세요."),
});

export const adminQuotesRouter = router({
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
      return saveAdminQuote(input as any, ctx.user.openId);
    }),

  list: agentProcedure
    .input(z.object({ consultationId: z.string() }))
    .query(async ({ input }) => {
      return listAdminQuotes(input.consultationId);
    }),

  getLatest: publicProcedure
    .input(z.object({ consultationId: z.string() }))
    .query(async ({ input }) => {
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
