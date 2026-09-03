import { z } from "zod";
import { TRPCError } from "@trpc/server";
import {
  createAuditLog,
  deleteProductCatalogItem,
  getPublishedProducts,
  listAllAdminProducts,
  upsertProductCatalogItem,
  CatalogUnavailableError,
} from "../db.js";
import { firebaseAdminProcedure, firebaseAgentProcedure, publicProcedure, router } from "../_core/trpc.js";

export const productsRouter = router({
  published: publicProcedure.query(async () => {
    try {
      return await getPublishedProducts();
    } catch (err) {
      if (err instanceof CatalogUnavailableError) {
        throw new TRPCError({
          code: "SERVICE_UNAVAILABLE",
          message: "CATALOG_UNAVAILABLE",
          cause: err,
        });
      }
      throw err;
    }
  }),
  adminList: firebaseAgentProcedure.query(async () => {
    try {
      return await listAllAdminProducts();
    } catch (err) {
      if (err instanceof CatalogUnavailableError) {
        throw new TRPCError({
          code: "SERVICE_UNAVAILABLE",
          message: "CATALOG_UNAVAILABLE",
          cause: err,
        });
      }
      throw err;
    }
  }),
  upsert: firebaseAdminProcedure
    .input(
      z.object({
        id: z.string().min(1).max(96),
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
        monthlyFee: z.number().int().nonnegative(),
        rentalPlans: z.record(z.string(), z.number().int().nonnegative()).optional(),
        placementLabel: z.string().max(160).optional(),
        size: z.string().max(128).default("clamp(130px, 17vw, 260px)"),
        tags: z.array(z.string().max(96)).optional(),
        visible: z.boolean().default(true),
        sortOrder: z.number().int().default(0),
        positions: z
          .object({
            desktop: z.object({ left: z.number(), top: z.number() }).optional(),
            tablet: z.object({ left: z.number(), top: z.number() }).optional(),
            mobile: z.object({ left: z.number(), top: z.number() }).optional(),
          })
          .optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const { rentalPlans, positions, specs, tags, visible, ...baseProduct } = input;
      await upsertProductCatalogItem(
        {
          ...baseProduct,
          manufacturerModelNumber: baseProduct.manufacturerModelNumber ?? null,
          powerConsumption: baseProduct.powerConsumption ?? null,
          powerValue: baseProduct.powerValue ?? null,
          powerUnit: baseProduct.powerUnit ?? null,
          installationConditions: baseProduct.installationConditions ?? null,
          badge: baseProduct.badge ?? null,
          description: baseProduct.description ?? null,
          placementLabel: baseProduct.placementLabel ?? null,
          specsJson: specs,
          tagsJson: tags || [],
          visible: visible ? 1 : 0,
        },
        rentalPlans,
        positions
      );
      const actorId = ctx.user?.openId ?? "firebase-admin";
      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: "product.upsert",
        entityType: "product",
        entityId: input.id,
        afterJson: input,
      });
      return { success: true };
    }),
  delete: firebaseAdminProcedure
    .input(z.object({ id: z.string().min(1).max(96) }))
    .mutation(async ({ input, ctx }) => {
      await deleteProductCatalogItem(input.id);
      const actorId = ctx.user?.openId ?? "firebase-admin";
      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: "product.delete",
        entityType: "product",
        entityId: input.id,
      });
      return { success: true };
    }),
  bulkUpdateTags: firebaseAdminProcedure
    .input(
      z.object({
        productIds: z.array(z.string().min(1)),
        tagSlug: z.string().min(1),
        mode: z.enum(["add", "remove"]),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const { firestore } = await import("../_core/firestore.js");
      const batch = firestore.batch();

      for (const productId of input.productIds) {
        const ref = firestore.collection("products").doc(productId);
        const doc = await ref.get();
        if (doc.exists) {
          const currentTags: string[] = doc.data()?.tagsJson || [];
          let nextTags: string[];
          if (input.mode === "add") {
            nextTags = Array.from(new Set([...currentTags, input.tagSlug]));
          } else {
            nextTags = currentTags.filter((t) => t !== input.tagSlug);
          }
          batch.update(ref, { tagsJson: nextTags, updatedAt: new Date() });
        }
      }

      await batch.commit();

      const actorId = ctx.user?.openId ?? "firebase-admin";
      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: `product.bulk_tag_${input.mode}`,
        entityType: "product",
        entityId: input.tagSlug,
        afterJson: { productIds: input.productIds, tagSlug: input.tagSlug, mode: input.mode },
      });

      return { success: true, count: input.productIds.length };
    }),
});
