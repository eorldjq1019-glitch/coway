import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, branchScopedProcedure } from "../_core/trpc.js";
import { NOT_ADMIN_ERR_MSG } from "../../shared/const.js";
import { createAuditLog } from "../db/auditLogs.js";
import { createPromoLink, listPromoLinks } from "../db/promoLinks.js";
import { getPromoLinkCounts } from "../db/promoLinkCounts.js";

const MANAGER_PLUS = ["manager", "branch_manager", "president", "super_admin"];

export const promoLinkRouter = router({
  create: branchScopedProcedure
    .input(
      z.object({
        name: z.string(),
        slug: z.string(),
        utmSource: z.string().optional(),
        utmMedium: z.string().optional(),
        utmCampaign: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const role = ctx.user?.role ?? "";
      if (!MANAGER_PLUS.includes(role)) {
        throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
      }

      if (!ctx.isGlobalAdmin && !ctx.enforcedBranchId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "소속 지점이 없습니다." });
      }

      const branchId = ctx.enforcedBranchId;
      const actorId = ctx.user?.openId ?? ctx.user?.id ?? "unknown";
      const actorName = ctx.user?.name ?? ctx.user?.email ?? "관리자";

      await createPromoLink({
        name: input.name,
        slug: input.slug,
        utmSource: input.utmSource,
        utmMedium: input.utmMedium,
        utmCampaign: input.utmCampaign,
        branchId,
        createdById: actorId,
        createdByName: actorName,
      });

      const auditAction = "promo_link.create";
      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: auditAction,
        entityType: "promo_link",
        entityId: input.slug,
        afterJson: {
          name: input.name,
          slug: input.slug,
          utmSource: input.utmSource,
          utmMedium: input.utmMedium,
          utmCampaign: input.utmCampaign,
          branchId,
        },
      });

      return { success: true, slug: input.slug };
    }),

  list: branchScopedProcedure.query(async ({ ctx }) => {
    const role = ctx.user?.role ?? "";
    if (!MANAGER_PLUS.includes(role)) {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }
    return listPromoLinks(ctx.branchScope, role, ctx.user?.branchId);
  }),

  counts: branchScopedProcedure
    .input(
      z.union([
        z.object({ slugs: z.array(z.string()).max(20) }),
        z.array(z.string()).max(20),
      ])
    )
    .query(async ({ input, ctx }) => {
      const role = ctx.user?.role ?? "";
      if (!MANAGER_PLUS.includes(role)) {
        throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
      }
      const slugs = Array.isArray(input) ? input : input.slugs;
      return getPromoLinkCounts(slugs);
    }),
});
