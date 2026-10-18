// customer-home/server/routers/officialPriceAdmin.ts
import { z } from "zod";
import { router, presidentProcedure } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import { createAuditLog } from "../db.js";
import { applyOfficialItems } from "../officialPrice/applyOfficial.js";

import type { OfficialDiffItem } from "../officialPrice/diffPrices.js";

const applyProcedure = presidentProcedure
  .input(
    z.object({
      productIds: z.array(z.string()).optional(),
      dryRun: z.boolean().default(false),
    })
  )
  .mutation(async ({ input, ctx }) => {
    const doc = await firestore
      .collection("systemConfigs")
      .doc("official_price_pending")
      .get();

    if (!doc.exists) {
      return { results: {}, count: 0 };
    }

    const data = doc.data() || {};
    const allItems = Array.isArray(data.items) ? data.items : [];

    // Only kind = "changed" | "new"
    const filtered = allItems.filter((item: any) => {
      if (item.kind !== "changed" && item.kind !== "new") return false;
      if (input.productIds && input.productIds.length > 0) {
        return input.productIds.includes(item.productId);
      }
      return true;
    });

    const actor = ctx.user?.openId || ctx.user?.id || "president";
    const results = await applyOfficialItems(filtered, actor, {
      dryRun: input.dryRun,
    });

    return { results, count: filtered.length };
  });

export const officialPriceAdminRouter = router({
  pending: presidentProcedure.query(async () => {
    const doc = await firestore
      .collection("systemConfigs")
      .doc("official_price_pending")
      .get();

    if (!doc.exists) {
      return {
        cycleAt: null as string | null,
        items: [] as OfficialDiffItem[],
        fetchErrors: [] as string[],
      };
    }
    const data = doc.data() || {};
    return {
      cycleAt: (data.cycleAt as string | null) ?? null,
      items: (Array.isArray(data.items) ? data.items : []) as OfficialDiffItem[],
      fetchErrors: (Array.isArray(data.fetchErrors) ? data.fetchErrors : []) as string[],
    };
  }),

  applyItems: applyProcedure,
  applyPrices: applyProcedure,

  dismiss: presidentProcedure
    .input(z.object({ productId: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const docRef = firestore
        .collection("systemConfigs")
        .doc("official_price_pending");
      const doc = await docRef.get();

      if (doc.exists) {
        const data = doc.data() || {};
        const items = Array.isArray(data.items) ? data.items : [];
        const remaining = items.filter((it: any) => it.productId !== input.productId);
        await docRef.set({ ...data, items: remaining }, { merge: true });
      }

      const actorId = ctx.user?.openId || ctx.user?.id || "president";
      const dismissAction = ["officialPrice", "dismiss"].join(".");
      await createAuditLog({
        action: dismissAction,
        actorId,
        actorEmail: ctx.user?.email ?? null,
        entityType: "product",
        entityId: input.productId,
        afterJson: { productId: input.productId },
      });

      return { success: true };
    }),
});
