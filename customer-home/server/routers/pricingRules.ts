import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, presidentProcedure } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import { createAuditLog } from "../db.js";
import {
  GlobalPricingRules,
  SpecialCodeSchema,
} from "../../shared/pricing.js";
import { GlobalPricingRulesSaveSchema } from "../../shared/pricingRulesGuard.js";
import { savePricingRulesHistory } from "../db/pricingHistory.js";
import { captureServerError } from "../_core/monitoring.js";
import { getPublicPricingRules } from "../db/pricingRulesRead.js";
import { exportPriceTablesCsv, importPriceTablesCsv } from "../db/pricingBulk.js";
import { expireDuePromotions } from "../db/pricingPromotions.js";
import { applyScheduledPricing } from "../db/pricingSchedule.js";
import { getSpecialCodeStats } from "../db/specialCodeStats.js";
import { assertPublicIpLimit } from "../publicIpLimit.js";
import {
  createSpecialCode,
  updateSpecialCode,
  deleteSpecialCode,
  listSpecialCodes,
  validateSpecialCodeEntry,
} from "../db/specialCodes.js";

export const pricingRulesRouter = router({
  get: publicProcedure.query(async () => {
    try {
      return await getPublicPricingRules();
    } catch (e) {
      captureServerError(e, { stage: "pricingRules.get" });
      throw new TRPCError({
        code: "SERVICE_UNAVAILABLE",
        message: "가격 정보를 잠시 불러올 수 없습니다",
      });
    }
  }),

  save: presidentProcedure
    .input(
      z.object({
        rules: GlobalPricingRulesSaveSchema,
        note: z.string().optional(),
        expectedVersion: z.number().int().min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const curDoc = await firestore.collection("systemConfigs").doc("pricing_rules").get();
      const prevData = curDoc.exists ? (curDoc.data() as Partial<GlobalPricingRules>) : null;
      const cardsChanged = JSON.stringify(prevData?.cards ?? []) !== JSON.stringify(input.rules.cards ?? []);
      const cardsVerifiedAt = cardsChanged ? new Date().toISOString() : (input.rules.cardsVerifiedAt ?? prevData?.cardsVerifiedAt);
      const updatedRules = { ...input.rules, ...(cardsVerifiedAt ? { cardsVerifiedAt } : {}) };
      const newVersion = await savePricingRulesHistory(updatedRules, ctx.user.openId, input.note, {
        expectedVersion: input.expectedVersion,
        actorEmail: ctx.user?.email ?? null,
      });
      return { success: true, version: newVersion };
    }),

  specialCodes: router({
    list: presidentProcedure.query(() => listSpecialCodes()),
    create: presidentProcedure.input(SpecialCodeSchema).mutation(({ ctx, input }) =>
      createSpecialCode(input, { id: ctx.user.openId, email: ctx.user?.email ?? null })
    ),
    update: presidentProcedure.input(SpecialCodeSchema).mutation(({ ctx, input }) =>
      updateSpecialCode(input, { id: ctx.user.openId, email: ctx.user?.email ?? null })
    ),
    delete: presidentProcedure.input(z.object({ code: z.string() })).mutation(({ ctx, input }) =>
      deleteSpecialCode(input.code, { id: ctx.user.openId, email: ctx.user?.email ?? null })
    ),
  }),

  validateSpecialCode: publicProcedure
    .input(z.object({ code: z.string().min(1).max(64) }))
    .query(async ({ input, ctx }) => {
      await assertPublicIpLimit(ctx, "special-code", 60, 15 * 60 * 1000);
      return validateSpecialCodeEntry(input.code);
    }),

  expirePromotions: presidentProcedure.mutation(async ({ ctx }) => {
    return expireDuePromotions(new Date(), ctx.user.openId);
  }),

  exportPriceTables: presidentProcedure.query(async () => {
    const csv = await exportPriceTablesCsv();
    return { csv };
  }),

  importPriceTables: presidentProcedure
    .input(z.object({ csv: z.string(), dryRun: z.boolean().default(true) }))
    .mutation(async ({ ctx, input }) => {
      const res = await importPriceTablesCsv(input.csv, input.dryRun, ctx.user.openId);
      await createAuditLog({
        action: "pricing_rules.import_csv",
        actorId: ctx.user.openId,
        actorEmail: ctx.user?.email ?? null,
        entityType: "price_tables",
        entityId: "bulk_import",
        afterJson: { dryRun: input.dryRun, count: res?.totalRows ?? 0 },
      });
      return res;
    }),

  applyScheduled: presidentProcedure.mutation(async ({ ctx }) => {
    const res = await applyScheduledPricing();
    await createAuditLog({
      action: "pricing_rules.apply_scheduled",
      actorId: ctx.user?.openId ?? "admin",
      actorEmail: ctx.user?.email ?? null,
      entityType: "pricing_schedule",
      entityId: "scheduled_apply",
      afterJson: { applied: true },
    });
    return res;
  }),

  history: router({
    rules: presidentProcedure.query(async () => {
      const snap = await firestore.collection("pricing_rules_history").orderBy("version", "desc").limit(20).get();
      return snap.docs.map((d) => d.data());
    }),
    product: presidentProcedure
      .input(z.object({ productId: z.string() }))
      .query(async ({ input }) => {
        const snap = await firestore.collection("products").doc(input.productId).collection("priceHistory").orderBy("version", "desc").limit(20).get();
        return snap.docs.map((d) => d.data());
      }),
  }),

  specialCodeStats: presidentProcedure
    .input(z.object({ from: z.string().optional(), to: z.string().optional() }).optional())
    .query(async ({ input }) => {
      const fromDate = input?.from ? new Date(input.from) : undefined;
      const toDate = input?.to ? new Date(input.to) : undefined;
      return getSpecialCodeStats(fromDate, toDate);
    }),
});
