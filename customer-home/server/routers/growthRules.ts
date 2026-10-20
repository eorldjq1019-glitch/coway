import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { firebaseAdminProcedure, presidentProcedure, publicProcedure, router } from "../_core/trpc.js";
import { cachedPublicRead } from "../db/publicReadCache.js";
import {
  createAuditLog, listProductCompatibilityRules, listPromotionRules,
  updateProductCompatibilityRule, updatePromotionRule,
} from "../db.js";
import {
  updatePromotionRule as editPromotionRule,
  deletePromotionRule as removePromotionRule,
  updateCompatibilityRule as editCompatibilityRule,
  deleteCompatibilityRule as removeCompatibilityRule,
} from "../db/businessRulesEdit.js";

const idInput = z.string().min(1).max(128);

const audit = (ctx: { user?: { openId?: string; email?: string | null } | null }, action: string, entityType: string, entityId: string, afterJson: Record<string, unknown>) =>
  createAuditLog({ actorId: ctx.user?.openId ?? "firebase-admin", actorEmail: ctx.user?.email ?? null, action, entityType, entityId, afterJson });

export async function loadGrowthPublic(): Promise<{
  promotions: Array<{
    id: string;
    name: string;
    message: string;
    productIds: string[];
    priority: number;
    startsAtMs: number | null;
    endsAtMs: number | null;
  }>;
  combos: Array<{
    id: string;
    name: string;
    message: string;
    productIds: string[];
  }>;
}> {
  const now = Date.now();
  const promos = await listPromotionRules({ activeOnly: true });
  const promotions = promos
    .filter((p) => p.status === "active")
    .map((p) => {
      const benefit = p.benefitJson as { message?: string } | null;
      const cond = p.conditionsJson as { productIds?: unknown } | null;
      return {
        id: p.id,
        name: p.name,
        message: benefit?.message ?? "",
        productIds: Array.isArray(cond?.productIds) ? (cond.productIds as string[]) : [],
        priority: p.priority ?? 100,
        startsAtMs: p.startsAt ? p.startsAt.getTime() : null,
        endsAtMs: p.endsAt ? p.endsAt.getTime() : null,
      };
    })
    .filter((p) => p.endsAtMs === null || p.endsAtMs > now);
  const rules = await listProductCompatibilityRules(true);
  const combos = rules
    .filter((r) => r.ruleType === "recommended" || r.ruleType === "compatible")
    .slice(0, 50)
    .map((r) => ({ id: r.id, name: r.name, message: r.message, productIds: r.productIds }));
  return { promotions, combos };
}

export const growthRulesRouter = router({
  public: publicProcedure.query(async () => {
    const cached = await cachedPublicRead("growth:public", loadGrowthPublic);

    const now = Date.now();
    const promotions = cached.promotions
      .filter((p) => (p.startsAtMs === null || p.startsAtMs <= now) && (p.endsAtMs === null || p.endsAtMs > now))
      .sort((a, b) => a.priority - b.priority)
      .slice(0, 5)
      .map(({ id, name, message, productIds }) => ({ id, name, message, productIds }));

    return { promotions, combos: cached.combos };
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
      const found = (await listPromotionRules({ id: input.id })).find((p) => p.id === input.id);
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

  updatePromotionRule: firebaseAdminProcedure
    .input(
      z.object({
        id: idInput,
        name: z.string().min(1).max(160).optional(),
        description: z.string().max(2000).nullable().optional(),
        productIds: z.array(z.string().min(1).max(96)).max(30).optional(),
        minProductCount: z.number().int().min(2).max(10).optional(),
        benefitMessage: z.string().min(1).max(1000).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await editPromotionRule(input.id, {
        name: input.name,
        description: input.description,
        productIds: input.productIds,
        minProductCount: input.minProductCount,
        benefitMessage: input.benefitMessage,
      });
      await audit(ctx, "growth.promotion_update", "promotionRule", input.id, input);
      return { ok: true };
    }),

  deletePromotionRule: presidentProcedure
    .input(z.object({ id: idInput }))
    .mutation(async ({ input, ctx }) => {
      await removePromotionRule(input.id);
      await audit(ctx, "growth.promotion_delete", "promotionRule", input.id, { deleted: true });
      return { ok: true };
    }),

  updateCompatibilityRule: firebaseAdminProcedure
    .input(
      z.object({
        id: idInput,
        name: z.string().min(1).max(160).optional(),
        description: z.string().max(2000).nullable().optional(),
        productIds: z.array(z.string().min(1).max(96)).min(2).max(12).optional(),
        message: z.string().min(1).max(1000).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await editCompatibilityRule(input.id, {
        name: input.name,
        description: input.description,
        productIds: input.productIds,
        message: input.message,
      });
      await audit(ctx, "growth.compat_update", "productCompatibilityRule", input.id, input);
      return { ok: true };
    }),

  deleteCompatibilityRule: presidentProcedure
    .input(z.object({ id: idInput }))
    .mutation(async ({ input, ctx }) => {
      await removeCompatibilityRule(input.id);
      await audit(ctx, "growth.compat_delete", "productCompatibilityRule", input.id, { deleted: true });
      return { ok: true };
    }),
});
