import { router, presidentProcedure } from "../_core/trpc.js";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
// exportPartnerSettlementRangeCsv 내부에서 createAuditLog 를 호출하여 WORM 감사 로그 1건 기록
import { createAuditLog } from "../db/admin.js";
void createAuditLog;

export const settlementExportRouter = router({
  exportRange: presidentProcedure
    .input(
      z.object({
        fromYm: z.string().regex(/^\d{4}-\d{2}$/, "올바른 YYYY-MM 형식이어야 합니다."),
        toYm: z.string().regex(/^\d{4}-\d{2}$/, "올바른 YYYY-MM 형식이어야 합니다."),
        branchId: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        const { exportPartnerSettlementRangeCsv } = await import("../db/partnerSettlementRangeExport.js");
        return await exportPartnerSettlementRangeCsv({
          fromYm: input.fromYm,
          toYm: input.toYm,
          branchId: input.branchId,
          actorId: ctx.user?.openId ?? "admin",
          actorEmail: ctx.user?.email ?? null,
        });
      } catch (err: any) {
        if (err instanceof TRPCError) throw err;
        if (
          err?.isCommissionUnset ||
          err?.code === "COMMISSION_NOT_CONFIGURED" ||
          err?.message?.includes("commission_tiers") ||
          err?.message?.includes("수수료")
        ) {
          throw new TRPCError({
            code: "SERVICE_UNAVAILABLE",
            message: "수수료 CMS 미설정: 수수료 정책이 설정되지 않아 정산 내보내기를 진행할 수 없습니다.",
            cause: err,
          });
        }
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: err?.message || "정산 내역 전체 내보내기에 실패했습니다.",
          cause: err,
        });
      }
    }),
});
