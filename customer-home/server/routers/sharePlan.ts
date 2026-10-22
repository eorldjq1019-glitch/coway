import { nanoid } from "nanoid";
import { z } from "zod";
import { publicProcedure, router } from "../_core/trpc.js";
import { createSharedRentalPlan, getActiveSharedRentalPlan } from "../db.js";
import { addSharedPlanVote, listSharedPlanVotes } from "../db/sharedPlans.js";
import { containsPii } from "../piiText.js";
import { assertRateLimit } from "../rateLimit.js";

export const sharePlanRouter = router({
  create: publicProcedure
    .input(
      z.object({
        productIds: z.array(z.string().min(1)).min(1).max(12),
        term: z.string().min(1).max(16),
        budget: z.string().min(1).max(24),
        monthlyTotal: z.number().int().nonnegative().max(10_000_000),
        // 공개 공유 페이지에 그대로 노출되므로 vote 코멘트와 같은 PII 검사를 건다.
        brandMessage: z.string().min(1).max(160).refine((s) => !containsPii(s), "연락처·이메일은 공유 메시지에 넣을 수 없습니다."),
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
          .max(50)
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
    .mutation(async ({ input, ctx }) => {
      const ip = (ctx.req.ip || "unknown").split(",")[0].trim();
      await assertRateLimit(`share-create:${ip}`, { maxRequests: 10, windowMs: 60 * 60 * 1000 });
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
        careType: plan.careType,
        channel: plan.channel,
        items: plan.items,
        snapshot: plan.snapshot,
      };
    }),

  vote: publicProcedure
    .input(
      z.object({
        token: z.string().min(6).max(16),
        deviceId: z.string().min(1).max(64),
        productId: z.string().min(1).max(64),
        type: z.enum(["like", "dislike"]),
        comment: z.string().max(120).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const ip = (ctx.req.ip || "unknown").split(",")[0].trim();
      await assertRateLimit(`share-vote:${ip}`, { maxRequests: 30, windowMs: 60 * 60 * 1000 });
      return await addSharedPlanVote(input);
    }),

  getVotes: publicProcedure
    .input(z.object({ token: z.string().min(6).max(16) }))
    .query(async ({ input }) => {
      // 만료되거나 없는 공유의 투표는 보여주지 않는다(resolve 와 같은 기준).
      if (!(await getActiveSharedRentalPlan(input.token))) return [];
      return await listSharedPlanVotes(input.token);
    }),
});
export default sharePlanRouter;
