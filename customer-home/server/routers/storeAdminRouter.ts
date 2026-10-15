import { z } from "zod";
import { router, managerProcedure } from "../_core/trpc.js";
import { createAuditLog } from "../db.js";
import { captureServerError } from "../_core/monitoring.js";
import {
  listCategoryTree,
  upsertCategory,
  deleteCategory,
  reorderCategories,
} from "../db/storeCategories.js";
import {
  listBanners,
  upsertBanner,
  deleteBanner,
  reorderBanners,
} from "../db/storeBanners.js";
import { listAdminReviews, deleteReview } from "../db/storeReviews.js";
import { moderateReview } from "../db/storeReviewSubmit.js";
import {
  categoryUpsertSchema,
  categoryReorderSchema,
  bannerUpsertSchema,
  bannerReorderSchema,
  reviewModerateSchema,
} from "../../shared/storeTypes.js";

async function logAudit(
  action: string,
  actor: { openId?: string; id?: string; email?: string | null } | undefined,
  entityType: string,
  entityId: string,
  afterJson?: Record<string, unknown>
): Promise<void> {
  try {
    await createAuditLog({
      action,
      actorId: actor?.openId ?? actor?.id ?? "unknown",
      actorEmail: actor?.email ?? null,
      entityType,
      entityId,
      afterJson: afterJson ?? null,
    });
  } catch (err) {
    await captureServerError(err, { stage: "storeAdminAudit", action });
  }
}

export const storeAdminRouter = router({
  categoryList: managerProcedure.query(async () => {
    return listCategoryTree({ includeHidden: true });
  }),

  categoryUpsert: managerProcedure
    .input(categoryUpsertSchema)
    .mutation(async ({ input, ctx }) => {
      const res = await upsertCategory(input, ctx.user);
      await logAudit("store.category_upsert", ctx.user, "storeCategory", res.id, input);
      return res;
    }),

  categoryDelete: managerProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const res = await deleteCategory(input.id);
      await logAudit("store.category_delete", ctx.user, "storeCategory", input.id);
      return res;
    }),

  categoryReorder: managerProcedure
    .input(categoryReorderSchema)
    .mutation(async ({ input, ctx }) => {
      const res = await reorderCategories(input.parentId, input.orderedIds);
      await logAudit("store.category_reorder", ctx.user, "storeCategory", input.parentId ?? "root", {
        parentId: input.parentId,
        orderedIds: input.orderedIds,
      });
      return res;
    }),

  bannerList: managerProcedure.query(async () => {
    return listBanners({ includeHidden: true });
  }),

  bannerUpsert: managerProcedure
    .input(bannerUpsertSchema)
    .mutation(async ({ input, ctx }) => {
      const res = await upsertBanner(input, ctx.user);
      await logAudit("store.banner_upsert", ctx.user, "storeBanner", res.id, input);
      return res;
    }),

  bannerDelete: managerProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const res = await deleteBanner(input.id);
      await logAudit("store.banner_delete", ctx.user, "storeBanner", input.id);
      return res;
    }),

  bannerReorder: managerProcedure
    .input(bannerReorderSchema)
    .mutation(async ({ input, ctx }) => {
      const res = await reorderBanners(input.kind, input.orderedIds);
      await logAudit("store.banner_reorder", ctx.user, "storeBanner", input.kind, {
        kind: input.kind,
        orderedIds: input.orderedIds,
      });
      return res;
    }),

  reviewList: managerProcedure.query(async () => {
    return listAdminReviews();
  }),

  reviewDelete: managerProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const res = await deleteReview(input.id);
      await logAudit("store.review_delete", ctx.user, "storeReview", input.id);
      return res;
    }),

  reviewModerate: managerProcedure
    .input(reviewModerateSchema)
    .mutation(async ({ input, ctx }) => {
      const res = await moderateReview(input.id, input.action);
      await logAudit("store.review_moderate", ctx.user, "storeReview", input.id, {
        action: input.action,
      });
      return res;
    }),
});
