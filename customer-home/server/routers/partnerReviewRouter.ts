import { z } from "zod";
import { router, managerProcedure, agentProcedure } from "../_core/trpc.js";
import {
  getPartnerReview,
  submitPartnerReview,
} from "../db/partnerOnboarding.js";
import {
  listComplianceFlags,
  resolveComplianceFlag,
} from "../db/partnerCompliance.js";

export const partnerReviewRouter = router({
  getReview: agentProcedure
    .input(z.object({ partnerId: z.string() }))
    .query(async ({ input }) => {
      return getPartnerReview(input.partnerId);
    }),

  submitReview: managerProcedure
    .input(
      z.object({
        partnerId: z.string(),
        idVerified: z.boolean(),
        bankAccountVerified: z.boolean(),
        trainingCompleted: z.boolean(),
        reviewStatus: z.enum(["approved", "rejected"]),
        reviewNotes: z.string().min(1, "심사 사유는 필수 입력입니다."),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await submitPartnerReview(input.partnerId, {
        ...input,
        reviewerId: ctx.user.openId,
      });
      return { success: true };
    }),

  complianceFlags: managerProcedure.query(async () => {
    return listComplianceFlags();
  }),

  resolveFlag: managerProcedure
    .input(
      z.object({
        flagId: z.string(),
        status: z.enum(["held", "cleared"]),
      })
    )
    .mutation(async ({ input }) => {
      await resolveComplianceFlag(input.flagId, input.status);
      return { success: true };
    }),
});
