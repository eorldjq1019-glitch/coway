import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { firebaseAdminProcedure, publicProcedure, router } from "../_core/trpc.js";
import { cachedPublicRead } from "../db/publicReadCache.js";
import {
  createAuditLog, listProductCompatibilityRules, listPromotionRules,
  updateProductCompatibilityRule, updatePromotionRule,
} from "../db.js";

const idInput = z.string().min(1).max(128);

const audit = (ctx: { user?: { openId?: string; email?: string | null } | null }, action: string, entityType: string, entityId: string, afterJson: Record<string, unknown>) =>
  createAuditLog({ actorId: ctx.user?.openId ?? "firebase-admin", actorEmail: ctx.user?.email ?? null, action, entityType, entityId, afterJson });

export const growthRulesRouter = router({
  public: publicProcedure.query(async () => {
    return cachedPublicRead("growth:public", async () => {
      const now = Date.now();
      const promos = await listPromotionRules();
      const promotions = promos
        .filter((p) => p.status === "active"
          && (!p.startsAt || p.startsAt.getTime() <= now)
          && (!p.endsAt || p.endsAt.getTime() > now))
        .sort((a, b) => a.priority - b.priority)
        .slice(0, 5)
        .map((p) => {
          const benefit = p.benefitJson as { message?: string } | null;
          const cond = p.conditionsJson as { productIds?: unknown } | null;
          return {
            id: p.id,
            name: p.name,
            message: benefit?.message ?? "",
            productIds: Array.isArray(cond?.productIds) ? (cond.productIds as string[]) : [],
          };
        });
      const rules = await listProductCompatibilityRules(true);
      const combos = rules
        .filter((r) => r.ruleType === "recommended" || r.ruleType === "compatible")
        .slice(0, 50)
        .map((r) => ({ id: r.id, name: r.name, message: r.message, productIds: r.productIds }));
      return { promotions, combos };
    });
  }),

  setPromotionStatus: firebaseAdminProcedure
    .input(z.object({ id: idInput, status: z.enum(["active", "paused"]) }))
    .mutation(async ({ input, ctx }) => {
      await updatePromotionRule(input.id, { status: input.status });
      await audit(ctx, "growth.promotion_status", "promotionRule", input.id, { status: input.status });
      return { ok: true };
    }),

  setPromotionProducts: firebaseAdminProcedure
    .input(z.object({ id: idInput, productIds: z.array(z.string().min(1).max(96)).max(30) }))
    .mutation(async ({ input, ctx }) => {
      const found = (await listPromotionRules()).find((p) => p.id === input.id);
      if (!found) throw new TRPCError({ code: "NOT_FOUND" });
      const base = (found.conditionsJson ?? {}) as Record<string, unknown>;
      await updatePromotionRule(input.id, { conditionsJson: { ...base, productIds: input.productIds } });
      await audit(ctx, "growth.promotion_products", "promotionRule", input.id, { productIds: input.productIds });
      return { ok: true };
    }),

  setCompatibilityActive: firebaseAdminProcedure
    .input(z.object({ id: idInput, active: z.boolean() }))
    .mutation(async ({ input, ctx }) => {
      await updateProductCompatibilityRule(input.id, { active: input.active ? 1 : 0 });
      await audit(ctx, "growth.compat_toggle", "productCompatibilityRule", input.id, { active: input.active });
      return { ok: true };
    }),
});
