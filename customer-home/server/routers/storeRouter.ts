import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure } from "../_core/trpc.js";
import { listCategoryTree, resolveCategoryProducts } from "../db/storeCategories.js";
import { listBanners } from "../db/storeBanners.js";
import { listPublicReviews } from "../db/storeReviews.js";
import { getPublicProduct } from "../db/storeProduct.js";
import { submitPendingReview } from "../db/storeReviewSubmit.js";
import { productsRouter } from "./products.js";
import { reviewQuerySchema, reviewSubmitSchema } from "../../shared/storeTypes.js";
import { assertRateLimit } from "../rateLimit.js";
import { hashIp } from "../db/partnerCompliance.js";
import { createAuditLog } from "../db.js";

export const storeRouter = router({
  categories: publicProcedure.query(async ({ ctx }) => {
    const tree = await listCategoryTree({ includeHidden: false });
    const published = await productsRouter.createCaller(ctx).published();
    return resolveCategoryProducts(tree, published);
  }),
  banners: publicProcedure.query(async () => {
    return listBanners({ includeHidden: false });
  }),
  reviews: publicProcedure
    .input(
      reviewQuerySchema
        .extend({
          categories: z.array(z.string()).max(20).optional(),
        })
        .optional()
    )
    .query(async ({ input }) => {
      return listPublicReviews(input);
    }),
  product: publicProcedure
    .input(z.object({ id: z.string().min(1) }))
    .query(async ({ input, ctx }) => {
      const published = await productsRouter.createCaller(ctx).published();
      return getPublicProduct(input.id, published);
    }),
  submitReview: publicProcedure
    .input(reviewSubmitSchema)
    .mutation(async ({ input, ctx }) => {
      if (input.website && input.website.trim().length > 0) {
        return { success: true };
      }

      const ip = (ctx.req?.ip || "unknown").split(",")[0].trim();
      try {
        await assertRateLimit(`review:${ip}`, { maxRequests: 3, windowMs: 15 * 60 * 1000 });
      } catch (err) {
        if (err instanceof TRPCError && err.code === "TOO_MANY_REQUESTS") {
          throw new TRPCError({
            code: "TOO_MANY_REQUESTS",
            message: "잠시 후 다시 시도해 주세요",
          });
        }
        throw err;
      }

      return submitPendingReview(input, { ipHash: hashIp(ip) });
    }),
});
