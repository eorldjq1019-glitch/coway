import { z } from "zod";
import { router, publicProcedure, presidentProcedure } from "../_core/trpc.js";
import { getLegalDoc, updateLegalDoc, listLegalDocHistory } from "../db/legalDocs.js";

const DocIdSchema = z.enum(["privacy_policy", "terms_of_service"]);

export const legalRouter = router({
  get: publicProcedure
    .input(z.object({ docId: DocIdSchema }))
    .query(async ({ input }) => {
      return getLegalDoc(input.docId);
    }),

  update: presidentProcedure
    .input(
      z.object({
        docId: DocIdSchema,
        contentMd: z.string().min(10),
        effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD 형식이어야 합니다."),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const updatedBy = ctx.user?.name || ctx.user?.openId || "admin";
      const doc = await updateLegalDoc(input.docId, input.contentMd, input.effectiveDate, updatedBy);
      return { success: true, doc };
    }),

  listVersions: presidentProcedure
    .input(z.object({ docId: DocIdSchema }))
    .query(async ({ input }) => {
      return listLegalDocHistory(input.docId);
    }),
});

export default legalRouter;
