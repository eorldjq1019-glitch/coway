import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createAuditLog, deleteProductCatalogItem, getPublishedProducts, listAllAdminProducts, reorderProducts, upsertProductCatalogItem, CatalogUnavailableError } from "../db.js";
import { productPricingFieldsSchema } from "../db/productPricingSchema.js";
import { saveProductPriceHistory } from "../db/pricingHistory.js";
import { autoMatchProductImages, invalidateCatalogCache } from "../db/catalogMutations.js";
import { seedCatalogFromManifest } from "../db/catalogSeedFromManifest.js";
import { getPublishedSceneProductOrders } from "../db/catalogMediaAndTags.js";
import { firebaseAdminProcedure, firebaseAgentProcedure, presidentProcedure, publicProcedure, router } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import { deduplicatePublishedProducts, resolveCategoryAlias } from "../../shared/categoryLabels.js";
import { SIZE_SCALE_MIN, SIZE_SCALE_MAX } from "../../shared/sceneAnchorTypes.js";
import { maskName } from "../../shared/pii.js";
import { assertPublicIpLimit } from "../publicIpLimit.js";

export function maskPartnerName(name: string): string {
  const t = name?.trim();
  return t ? maskName(t) : "파트너";
}

export const productUpsertInput = z.object({
  id: z.string().min(1).max(96),
  expectedVersion: z.number().int().optional(),
  sceneId: z.string().min(1).max(64),
  name: z.string().min(1).max(160),
  category: z.string().min(1).max(96),
  model: z.string().min(1).max(160),
  manufacturerModelNumber: z.string().max(160).optional(),
  powerConsumption: z.string().max(96).optional(),
  powerValue: z.number().int().optional(),
  powerUnit: z.enum(["W", "kWh/월", "kWh/년"]).optional(),
  installationConditions: z.string().max(255).optional(),
  badge: z.enum(["추천", "베스트"]).optional(),
  image: z.string().min(1).max(1024),
  specs: z.tuple([z.string(), z.string()]),
  description: z.string().max(2000).optional(),
  monthlyFee: z.number().int().min(0).max(99_999_999),
  rentalPlans: z.record(z.string().regex(/^\d{1,2}년$/), z.number().int().nonnegative()).refine((r) => Object.keys(r).length <= 12, "요금표는 12개까지").optional(),
  placementLabel: z.string().max(160).optional(),
  size: z.string().max(128).default("clamp(130px, 17vw, 260px)"),
  // 누끼 여백 편차 보정용 제품별 배율. 위치는 장면 앵커가 담당한다.
  sizeScale: z.number().min(SIZE_SCALE_MIN).max(SIZE_SCALE_MAX).optional(),
  tags: z.array(z.string().max(96)).optional(),
  visible: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
  positions: z.object({ desktop: z.object({ left: z.number(), top: z.number() }).optional(), tablet: z.object({ left: z.number(), top: z.number() }).optional(), mobile: z.object({ left: z.number(), top: z.number() }).optional() }).optional(),
  detailImages: z.array(z.string().url().startsWith("https://")).max(30).optional(),
  specsTable: z.array(z.object({ label: z.string().trim().min(1).max(40), value: z.string().trim().min(1).max(200) })).max(60).optional(),
}).merge(productPricingFieldsSchema).refine(
  (data) => (data as any).status !== "active" || Boolean((data as any).priceTable?.cells && (data as any).priceTable.cells.length > 0),
  { message: "게시 상품은 가격 셀이 1개 이상 필요합니다" }
);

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
      const sched = await (await import("../db/pricingScheduleSplit.js")).maybeSchedulePriceTable(input.id, input.priceTable, ctx.user?.email ?? ctx.user?.openId ?? "admin");
      const cleanBaseProduct: any = Object.fromEntries(Object.entries(baseProduct).filter(([k, v]) => v !== undefined && (!sched.scheduled || k !== "priceTable")));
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
        positions
      );
      const actorId = ctx.user?.openId ?? "firebase-admin";
      await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "product.upsert", entityType: "product", entityId: input.id, afterJson: { ...input, version: res.version } });
      if (input.priceTable && !sched.scheduled) await saveProductPriceHistory(input.id, input.priceTable, actorId);
      return { success: true, version: res.version };
    } catch (err: any) {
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
  seedManifest: presidentProcedure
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
