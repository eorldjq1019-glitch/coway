import { nanoid } from "nanoid";
import { z } from "zod";
import { publicProcedure, router } from "../_core/trpc.js";
import { createSharedRentalPlan, getActiveSharedRentalPlan } from "../db.js";
import { addSharedPlanVote, listSharedPlanVotes } from "../db/sharedPlans.js";

export const sharePlanRouter = router({
  create: publicProcedure
    .input(
      z.object({
        productIds: z.array(z.string().min(1)).min(1).max(12),
        term: z.string().min(1).max(16),
        budget: z.string().min(1).max(24),
        monthlyTotal: z.number().int().nonnegative(),
        brandMessage: z.string().min(1).max(160),
        expiresInDays: z.number().int().min(1).max(30).default(30),
        careType: z.enum(["visit", "self"]).optional(),
        channel: z.enum(["general", "special"]).optional(),
        items: z
          .array(
            z.object({
              productId: z.string(),
              variantId: z.string().optional(),
              term: z.union([z.number(), z.string()]).optional(),
              careType: z.enum(["visit", "self"]).optional(),
              channel: z.enum(["general", "special"]).optional(),
            })
          )
          .optional(),
        snapshot: z
          .object({
            housing: z.string().optional(),
            room: z.string().optional(),
            items: z
              .array(
                z.object({
                  productId: z.string(),
                  variantId: z.string().optional(),
                  term: z.union([z.number(), z.string()]).optional(),
                })
              )
              .max(20),
            savedAt: z.string().optional(),
          })
          .optional(),
      })
    )
    .mutation(async ({ input }) => {
      const expiresAt = new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000);
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const token = nanoid(10);
        try {
          await createSharedRentalPlan({ ...input, token, expiresAt });
          return { token, expiresAt };
        } catch (error) {
          if (attempt === 2) throw error;
        }
      }
      throw new Error("공유 링크를 만들지 못했습니다.");
    }),

  resolve: publicProcedure
    .input(z.object({ token: z.string().min(6).max(16) }))
    .query(async ({ input }) => {
      const plan = await getActiveSharedRentalPlan(input.token);
      if (!plan) return null;
      return {
        token: plan.token,
        productIds: plan.productIds,
        term: plan.term,
        budget: plan.budget,
        monthlyTotal: plan.monthlyTotal,
        brandMessage: plan.brandMessage,
        expiresAt: plan.expiresAt,
        careType: (plan as any).careType,
        channel: (plan as any).channel,
        items: (plan as any).items,
        snapshot: (plan as any).snapshot,
      };
    }),

  vote: publicProcedure
    .input(
      z.object({
        token: z.string().min(6).max(16),
        deviceId: z.string().min(1),
        productId: z.string().min(1),
        type: z.enum(["like", "dislike"]),
        comment: z.string().max(120).optional(),
      })
    )
    .mutation(async ({ input }) => {
      return await addSharedPlanVote(input);
    }),

  getVotes: publicProcedure
    .input(z.object({ token: z.string().min(6).max(16) }))
    .query(async ({ input }) => {
      return await listSharedPlanVotes(input.token);
    }),
});
export default sharePlanRouter;
