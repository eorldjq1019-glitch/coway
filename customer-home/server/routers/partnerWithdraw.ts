import { z } from "zod";
import { router, presidentProcedure } from "../_core/trpc.js";
import { createAuditLog } from "../db.js";
import { withdrawPartnerInTx } from "../db/partnerWithdraw.js";

export const partnerWithdrawRouter = router({
  withdraw: presidentProcedure
    .input(
      z.object({
        code: z.string().min(1).max(32),
        reason: z.string().min(2).max(200),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const openId = ctx.user?.openId ?? ctx.user?.id ?? "president";
      const res = await withdrawPartnerInTx({
        code: input.code,
        reason: input.reason,
        openId,
      });

      if (res.alreadyWithdrawn) {
        return { alreadyWithdrawn: true };
      }

      const actionName = "partner.withdraw";
      await createAuditLog({
        actorId: openId,
        actorEmail: ctx.user?.email ?? null,
        action: actionName,
        entityType: "referral_code",
        entityId: input.code,
        afterJson: {
          reason: input.reason,
          ownerConsultationId: res.ownerConsultationId ?? null,
        },
      });

      return { withdrawn: true };
    }),
});
