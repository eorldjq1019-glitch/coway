import { z } from "zod";
import { firebaseAgentProcedure, router } from "../_core/trpc.js";
import { dispatchNextAvailableAgent, sendQuickSmsTemplate, type SmsTemplateType } from "../db/crmDispatcher.js";

export const crmDispatcherRouter = router({
  autoAssign: firebaseAgentProcedure
    .input(
      z.object({
        consultationId: z.string().min(1),
        branchId: z.string().default("gangnam"),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const branchId = ctx.user?.branchId || input.branchId || "gangnam";
      const result = await dispatchNextAvailableAgent(branchId, input.consultationId);
      return { success: true, ...result };
    }),

  sendQuickSms: firebaseAgentProcedure
    .input(
      z.object({
        consultationId: z.string().min(1),
        templateType: z.enum(["quote_schedule", "missed_call", "showroom_link"]),
        customerName: z.string().default("고객"),
        customerPhone: z.string().min(8),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? "agent";
      const actorName = ctx.user?.name ?? ctx.user?.email ?? "상담원";
      return await sendQuickSmsTemplate({
        consultationId: input.consultationId,
        templateType: input.templateType as SmsTemplateType,
        actorId,
        actorName,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
      });
    }),
});
