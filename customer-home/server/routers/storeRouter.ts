import { z } from "zod";
import { router, publicProcedure } from "../_core/trpc.js";
import { listCategoryTree, resolveCategoryProducts } from "../db/storeCategories.js";
import { listBanners } from "../db/storeBanners.js";
import { listPublicReviews } from "../db/storeReviews.js";
import { getPublicProduct } from "../db/storeProduct.js";
import { productsRouter } from "./products.js";
import { reviewQuerySchema } from "../../shared/storeTypes.js";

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
});
