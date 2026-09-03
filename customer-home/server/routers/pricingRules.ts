import { z } from "zod";
import { router, publicProcedure, presidentProcedure, managerProcedure } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import {
  DEFAULT_PRICING_RULES,
  GlobalPricingRules,
  SpecialCodeSchema,
  SpecialCode,
} from "../../shared/pricing.js";
import { savePricingRulesHistory } from "../db/pricingHistory.js";

import { exportPriceTablesCsv, importPriceTablesCsv } from "../db/pricingBulk.js";
import { applyScheduledPricing } from "../db/pricingSchedule.js";
import { getSpecialCodeStats } from "../db/specialCodeStats.js";

export const pricingRulesRouter = router({
  get: publicProcedure.query(async () => {
    try {
      const doc = await firestore.collection("systemConfigs").doc("pricing_rules").get();
      if (!doc.exists) return DEFAULT_PRICING_RULES;
      const data = doc.data() as Partial<GlobalPricingRules>;
      return { ...DEFAULT_PRICING_RULES, ...data, version: data?.version || 1 };
    } catch {
      return DEFAULT_PRICING_RULES;
    }
  }),

  save: presidentProcedure
    .input(z.object({ rules: z.any(), note: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const newVersion = await savePricingRulesHistory(input.rules, ctx.user.openId, input.note);
      return { success: true, version: newVersion };
    }),

  specialCodes: router({
    list: presidentProcedure.query(async () => {
      const snap = await firestore.collection("special_codes").get();
      return snap.docs.map((d) => ({ ...d.data(), code: d.id } as SpecialCode));
    }),

    create: presidentProcedure
      .input(SpecialCodeSchema)
      .mutation(async ({ input }) => {
        await firestore.collection("special_codes").doc(input.code).set(input);
        return { success: true };
      }),

    update: presidentProcedure
      .input(SpecialCodeSchema)
      .mutation(async ({ input }) => {
        await firestore.collection("special_codes").doc(input.code).set(input, { merge: true });
        return { success: true };
      }),

    delete: presidentProcedure
      .input(z.object({ code: z.string() }))
      .mutation(async ({ input }) => {
        await firestore.collection("special_codes").doc(input.code).delete();
        return { success: true };
      }),
  }),

  validateSpecialCode: publicProcedure
    .input(z.object({ code: z.string() }))
    .query(async ({ input }) => {
      if (!input.code) return null;
      try {
        const doc = await firestore.collection("special_codes").doc(input.code).get();
        if (!doc.exists) return null;
        const data = doc.data() as SpecialCode;
        if (!data.active) return null;
        const now = new Date();
        if (data.validFrom && new Date(data.validFrom) > now) return null;
        if (data.validTo && new Date(data.validTo) < now) return null;
        return data;
      } catch {
        return null;
      }
    }),

  expirePromotions: presidentProcedure.mutation(async ({ ctx }) => {
    const snap = await firestore.collection("products").get();
    const now = new Date();
    let expiredCount = 0;
    const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    let notifiedCount = 0;

    for (const doc of snap.docs) {
      const data = doc.data() as any;
      if (!data.promotions || !Array.isArray(data.promotions)) continue;
      let changed = false;
      const updatedPromos = data.promotions.map((p: any) => {
        if (p.to && new Date(p.to) < now && p.status !== "expired") {
          expiredCount++;
          changed = true;
          return { ...p, status: "expired" };
        }
        if (p.to && new Date(p.to) <= sevenDaysLater && p.status !== "expired") notifiedCount++;
        return p;
      });
      if (changed) await doc.ref.set({ promotions: updatedPromos }, { merge: true });
    }

    if (expiredCount > 0) {
      await firestore.collection("auditLogs").add({
        action: "promotions.auto_expire",
        actor: ctx.user.openId,
        detail: `기한 만료 프로모션 ${expiredCount}건 자동 만료`,
        timestamp: new Date(),
      });
    }
    return { expiredCount, notifiedCount };
  }),

  exportPriceTables: presidentProcedure.query(async () => {
    const csv = await exportPriceTablesCsv();
    return { csv };
  }),

  importPriceTables: presidentProcedure
    .input(z.object({ csv: z.string(), dryRun: z.boolean().default(true) }))
    .mutation(async ({ ctx, input }) => {
      return importPriceTablesCsv(input.csv, input.dryRun, ctx.user.openId);
    }),

  applyScheduled: presidentProcedure.mutation(async () => {
    return applyScheduledPricing();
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

  specialCodeStats: managerProcedure
    .input(z.object({ from: z.string().optional(), to: z.string().optional() }).optional())
    .query(async ({ input }) => {
      const fromDate = input?.from ? new Date(input.from) : undefined;
      const toDate = input?.to ? new Date(input.to) : undefined;
      return getSpecialCodeStats(fromDate, toDate);
    }),
});
