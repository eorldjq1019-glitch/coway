import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, presidentProcedure } from "../_core/trpc.js";
import { getLegalDoc, getEffectiveLegalDoc, updateLegalDoc, listLegalDocHistory } from "../db/legalDocs.js";
import { hasLegalDocPlaceholders } from "../../shared/legalPlaceholders.js";

const DocIdSchema = z.enum(["privacy_policy", "terms_of_service"]);

function isValidCalendarDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [yStr, mStr, dStr] = dateStr.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  return (
    utcDate.getUTCFullYear() === y &&
    utcDate.getUTCMonth() === m - 1 &&
    utcDate.getUTCDate() === d
  );
}

export const legalRouter = router({
  get: publicProcedure
    .input(z.object({ docId: DocIdSchema }))
    .query(async ({ input }) => {
      return getEffectiveLegalDoc(input.docId);
    }),

  getForAdmin: presidentProcedure
    .input(z.object({ docId: DocIdSchema }))
    .query(async ({ input }) => getLegalDoc(input.docId)),

  update: presidentProcedure
    .input(
      z.object({
        docId: DocIdSchema,
        contentMd: z.string().min(10),
        effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD 형식이어야 합니다."),
        expectedVersion: z.number().int().min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // ⓪ contentMd 를 trim() 한 길이가 10 미만이면 BAD_REQUEST (공백만인 본문 차단)
      if (input.contentMd.trim().length < 10) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "약관 내용은 공백 제외 최소 10자 이상이어야 합니다.",
        });
      }

      // ① hasLegalDocPlaceholders(contentMd) 면 BAD_REQUEST
      if (hasLegalDocPlaceholders(input.contentMd)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "본문에 채워지지 않은 {{…}} 항목이 남아 있습니다.",
        });
      }

      // ② effectiveDate 가 실제 달력 날짜 아니면 BAD_REQUEST
      if (!isValidCalendarDate(input.effectiveDate)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "유효한 달력 날짜(YYYY-MM-DD)여야 합니다.",
        });
      }

      // ③ 현재 문서 effectiveDate 보다 이른 날짜면 BAD_REQUEST
      const current = await getLegalDoc(input.docId);
      if (input.effectiveDate < current.effectiveDate) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `시행일은 현재 시행일(${current.effectiveDate})보다 빠를 수 없습니다.`,
        });
      }

      const updatedBy = ctx.user?.name || ctx.user?.openId || "admin";
      const doc = await updateLegalDoc(
        input.docId,
        input.contentMd,
        input.effectiveDate,
        updatedBy,
        input.expectedVersion,
        {
          actorId: ctx.user?.openId ?? "president",
          actorEmail: ctx.user?.email ?? null,
        }
      );

      return { success: true, doc };
    }),

  listVersions: presidentProcedure
    .input(z.object({ docId: DocIdSchema }))
    .query(async ({ input }) => {
      return listLegalDocHistory(input.docId);
    }),
});

export default legalRouter;
