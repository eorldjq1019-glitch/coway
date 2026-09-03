import { z } from "zod";
import { router, publicProcedure, presidentProcedure } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import {
  DEFAULT_PRICING_RULES,
  GlobalPricingRules,
  SpecialCodeSchema,
  SpecialCode,
} from "../../shared/pricing.js";
import { savePricingRulesHistory } from "../db/pricingHistory.js";

export const pricingRulesRouter = router({
  get: publicProcedure.query(async () => {
    try {
      const doc = await firestore.collection("systemConfigs").doc("pricing_rules").get();
      if (!doc.exists) return DEFAULT_PRICING_RULES;
      const data = doc.data() as Partial<GlobalPricingRules>;
      return {
        ...DEFAULT_PRICING_RULES,
        ...data,
        version: data?.version || 1,
      };
    } catch {
      return DEFAULT_PRICING_RULES;
    }
  }),

  save: presidentProcedure
    .input(z.object({ rules: z.any(), note: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const newVersion = await savePricingRulesHistory(
        input.rules,
        ctx.user.openId,
        input.note
      );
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

  expirePromotions: presidentProcedure.mutation(async () => {
    return { expiredCount: 0 };
  }),

  exportPriceTables: presidentProcedure.query(async () => {
    return { csv: "" };
  }),

  importPriceTables: presidentProcedure
    .input(z.object({ csv: z.string(), dryRun: z.boolean().default(true) }))
    .mutation(async () => {
      return { success: true, changedCount: 0 };
    }),

  specialCodeStats: presidentProcedure.query(async () => {
    return [];
  }),
});
