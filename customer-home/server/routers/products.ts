import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createAuditLog, deleteProductCatalogItem, getPublishedProducts, listAllAdminProducts, reorderProducts, upsertProductCatalogItem, CatalogUnavailableError } from "../db.js";
import { saveProductPriceHistory } from "../db/pricingHistory.js";
import { autoMatchProductImages, invalidateCatalogCache } from "../db/catalogMutations.js";
import { seedCatalogFromManifest } from "../db/catalogSeedFromManifest.js";
import { getPublishedSceneProductOrders } from "../db/catalogMediaAndTags.js";
import { firebaseAdminProcedure, firebaseAgentProcedure, presidentProcedure, developerProcedure, publicProcedure, router } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import { deduplicatePublishedProducts, resolveCategoryAlias } from "../../shared/categoryLabels.js";
import { maskName } from "../../shared/pii.js";
import { assertPublicIpLimit } from "../publicIpLimit.js";
import { productUpsertInput } from "../productUpsertSchema.js";

export function maskPartnerName(name: string): string {
  const t = name?.trim();
  return t ? maskName(t) : "파트너";
}

export { productUpsertInput };

export const productsRouter = router({
  published: publicProcedure.query(async () => {
    try {
      const prods = await getPublishedProducts();
      const deduped = deduplicatePublishedProducts(prods);
      const CATS = ["정수기", "공기청정기", "비데", "매트리스", "인덕션", "연수기", "의류청정기", "안마의자"];
      const sorted = [...deduped].sort((a, b) => {
        const catA = resolveCategoryAlias(a.category), catB = resolveCategoryAlias(b.category);
        const ai = CATS.indexOf(catA), bi = CATS.indexOf(catB);
        if (ai !== -1 && bi !== -1) return ai - bi || (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
        return ai !== -1 ? -1 : bi !== -1 ? 1 : (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
      });
      return sorted.map((p) => {
        const { detailImages: _d, specsTable: _s, sceneImages: _sc, ...rest } = p as any;
        return {
          ...rest,
          category: resolveCategoryAlias(p.category),
          monthlyFee: (p as any).monthlyFee === null ? null : ((p as any).monthlyFee ?? null),
          variants: (((p as any).variants || []) as any[]).map((v: any) => ({
            id: v.id, modelCode: v.modelCode, colorName: v.colorName, thumbUrl: v.thumbUrl || v.productImage || "", imageUrl: v.imageUrl || "",
          })),
        };
      });
    } catch (err) {
      if (err instanceof CatalogUnavailableError) throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "CATALOG_UNAVAILABLE", cause: err });
      throw err;
    }
  }),
  adminList: firebaseAgentProcedure.query(async () => {
    try {
      return await listAllAdminProducts();
    } catch (err) {
      if (err instanceof CatalogUnavailableError) throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "CATALOG_UNAVAILABLE", cause: err });
      throw err;
    }
  }),
  upsert: firebaseAdminProcedure.input(productUpsertInput).mutation(async ({ input, ctx }) => {
    try {
      const { rentalPlans, positions, specs, tags, visible, expectedVersion, ...baseProduct } = input;
      const { isPriceTableScheduled } = await import("../db/pricingScheduleSplit.js");
      const sched = isPriceTableScheduled(input.priceTable);
      const cleanBaseProduct: any = Object.fromEntries(Object.entries(baseProduct).filter(([k, v]) => v !== undefined && (!sched.scheduled || k !== "priceTable")));
      const actor = ctx.user?.email ?? ctx.user?.openId ?? "admin";
      const scheduleOption = sched.scheduled && input.priceTable
        ? { priceTable: input.priceTable, actor, actorEmail: ctx.user?.email ?? null }
        : undefined;
      const res = await upsertProductCatalogItem(
        {
          ...cleanBaseProduct,
          expectedVersion,
          manufacturerModelNumber: baseProduct.manufacturerModelNumber ?? null, powerConsumption: baseProduct.powerConsumption ?? null,
          powerValue: baseProduct.powerValue ?? null, powerUnit: baseProduct.powerUnit ?? null,
          installationConditions: baseProduct.installationConditions ?? null, badge: baseProduct.badge ?? null,
          description: baseProduct.description ?? null, placementLabel: baseProduct.placementLabel ?? null,
          specsJson: specs, tagsJson: tags || [], visible: visible ? 1 : 0,
        },
        rentalPlans,
        positions,
        ctx.user?.role ?? "anonymous",
        scheduleOption
      );
      const actorId = ctx.user?.openId ?? "firebase-admin";
      await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "product.upsert", entityType: "product", entityId: input.id, afterJson: { ...input, version: res.version } });
      if (input.priceTable && !sched.scheduled) await saveProductPriceHistory(input.id, input.priceTable, actorId);
      return { success: true, version: res.version };
    } catch (err: any) {
      if (err instanceof TRPCError) throw err;
      if (err?.message === "CONFLICT_VERSION_MISMATCH") throw new TRPCError({ code: "CONFLICT", message: "다른 관리자가 먼저 제품 정보를 수정했습니다. 새로고침 후 다시 시도해주세요." });
      throw err;
    }
  }),
  reorder: firebaseAdminProcedure
    .input(z.object({ items: z.array(z.object({ id: z.string().min(1), sortOrder: z.number().int() })).min(1) }))
    .mutation(async ({ input, ctx }) => {
      await reorderProducts(input.items);
      const actorId = ctx.user?.openId ?? "firebase-admin";
      await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "product.reorder", entityType: "product", entityId: "catalog", afterJson: { count: input.items.length } });
      return { success: true };
    }),
  delete: presidentProcedure.input(z.object({ id: z.string().min(1).max(96) })).mutation(async ({ input, ctx }) => {
    await deleteProductCatalogItem(input.id);
    const actorId = ctx.user?.openId ?? "firebase-admin";
    await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "product.delete", entityType: "product", entityId: input.id });
    return { success: true };
  }),
  bulkUpdateTags: firebaseAdminProcedure
    .input(z.object({ productIds: z.array(z.string().min(1)).max(500), tagSlug: z.string().min(1), mode: z.enum(["add", "remove"]) }))
    .mutation(async ({ input, ctx }) => {
      const batch = firestore.batch();
      for (const productId of input.productIds) {
        const ref = firestore.collection("products").doc(productId);
        const doc = await ref.get();
        if (doc.exists) {
          const currentTags: string[] = doc.data()?.tagsJson || [];
          const nextTags = input.mode === "add" ? Array.from(new Set([...currentTags, input.tagSlug])) : currentTags.filter((t) => t !== input.tagSlug);
          batch.update(ref, { tagsJson: nextTags, updatedAt: new Date() });
        }
      }
      await batch.commit();
      await invalidateCatalogCache();
      const actorId = ctx.user?.openId ?? "firebase-admin";
      await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: `product.bulk_tag_${input.mode}`, entityType: "product", entityId: input.tagSlug, afterJson: { productIds: input.productIds, tagSlug: input.tagSlug, mode: input.mode } });
      return { success: true, count: input.productIds.length };
    }),
  autoMatchImages: presidentProcedure
    .input(z.object({ apply: z.boolean().default(false) }).optional())
    .mutation(async ({ input, ctx }) => {
      const apply = Boolean(input?.apply);
      const res = await autoMatchProductImages({ apply });
      const actorId = ctx.user?.openId ?? "firebase-president";
      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: apply ? "product.auto_match_images.apply" : "product.auto_match_images.dry_run",
        entityType: "product",
        entityId: "catalog",
        afterJson: { matchedCount: res.matched.length, ambiguousCount: res.ambiguous.length, unmatchedCount: res.unmatched.length, apply },
      });
      return res;
    }),
  validateReferralCode: publicProcedure.input(z.object({ code: z.string().min(1).max(32) })).query(async ({ input, ctx }) => {
    await assertPublicIpLimit(ctx, "referral-code", 60, 15 * 60 * 1000);
    const trimmed = input.code.trim().toUpperCase();
    const snap = await firestore.collection("referralCodes").where("code", "==", trimmed).limit(1).get();
    if (snap.empty) return { valid: false, reason: "not_found" as const };
    const data = snap.docs[0].data();
    if (data.enabled === false) return { valid: false, reason: "expired" as const };
    const rawName = data.partnerName || data.ownerName || data.label || "담당 매니저";
    return { valid: true, code: trimmed, partnerName: maskPartnerName(rawName) };
  }),
  sceneOrders: publicProcedure
    .input(z.object({ sceneId: z.string().max(64).optional() }).optional())
    .query(({ input }) => getPublishedSceneProductOrders(input?.sceneId)),
  seedManifest: developerProcedure
    .input(z.object({ reason: z.string().min(1).max(255), apply: z.boolean().default(false) }))
    .mutation(async ({ input, ctx }) => {
      const apply = Boolean(input.apply);
      const res = await seedCatalogFromManifest({ dryRun: !apply });
      const actorId = ctx.user?.openId ?? "firebase-president";
      await createAuditLog({
        actorId, actorEmail: ctx.user?.email ?? null,
        action: "catalog.seed_manifest", entityType: "product", entityId: "manifest",
        afterJson: { reason: input.reason, apply, newCount: res.newCount, updatedCount: res.updatedCount, skippedCount: res.skippedCount },
      });
      return res;
    }),
  variantDetail: firebaseAgentProcedure
    .input(z.object({ productId: z.string().min(1) }))
    .query(async ({ input }) => {
      const doc = await firestore.collection("products").doc(input.productId).get();
      return doc.exists ? (doc.data()?.variants || []) : [];
    }),
});
