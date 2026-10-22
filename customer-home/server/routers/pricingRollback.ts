import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, presidentProcedure } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import { saveProductPriceHistory } from "../db/pricingHistory.js";
import { createAuditLog } from "../db.js";
import { invalidateCatalogCache } from "../db/catalogCache.js";
import { checkOutdatedLeads } from "../db/quoteOutdated.js";
import { FieldValue } from "firebase-admin/firestore";

export const pricingRollbackRouter = router({
  restoreProductPrice: presidentProcedure
    .input(
      z.object({
        productId: z.string().min(1).max(96),
        version: z.number().int().min(1),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const { productId, version } = input;
      const historyRef = firestore
        .collection("products")
        .doc(productId)
        .collection("priceHistory")
        .doc(String(version));
      const histSnap = await historyRef.get();
      if (!histSnap.exists) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "해당 가격 이력이 없습니다",
        });
      }
      const hist = histSnap.data() as { priceTable?: any } | undefined;
      if (!hist?.priceTable) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "해당 가격 이력이 없습니다",
        });
      }

      const productRef = firestore.collection("products").doc(productId);
      const prodSnap = await productRef.get();
      if (!prodSnap.exists) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "해당 제품을 찾을 수 없습니다",
        });
      }
      const prod = prodSnap.data() as { priceTable?: any } | undefined;
      const currentVersion = Number(prod?.priceTable?.version ?? 0);

      const actor = ctx.user?.email ?? ctx.user?.openId ?? "president";
      const restored = { ...hist.priceTable, version: currentVersion };
      const newVer = await saveProductPriceHistory(productId, restored, actor);

      await productRef.update({
        priceTable: {
          ...hist.priceTable,
          version: newVer,
          updatedAt: new Date().toISOString(),
          updatedBy: actor,
        },
        version: FieldValue.increment(1),
      });

      await createAuditLog({
        actorId: ctx.user?.openId ?? "president",
        actorEmail: ctx.user?.email ?? null,
        action: "pricing.product_restore",
        entityType: "product",
        entityId: productId,
        beforeJson: { version: currentVersion },
        afterJson: { restoredFrom: version, newVersion: newVer },
      });

      await invalidateCatalogCache();
      await checkOutdatedLeads().catch(() => undefined);

      return { newVersion: newVer };
    }),
});
