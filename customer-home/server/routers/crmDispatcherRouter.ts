import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { firebaseAgentProcedure, router } from "../_core/trpc.js";
import { dispatchNextAvailableAgent, prepareSmsTemplate, type SmsTemplateType } from "../db/crmDispatcher.js";
import { assertLeadAccessById } from "../leadAccessHelpers.js";
import { isConsultationLockEnabled } from "../db/consultationLockFlag.js";

const prepareSmsProcedure = firebaseAgentProcedure
  .input(
    z.object({
      consultationId: z.string().min(1),
      templateType: z.enum(["quote_schedule", "missed_call", "showroom_link"]),
      customerName: z.string().default("고객"),
      customerPhone: z.string().min(8),
    })
  )
  .mutation(async ({ input, ctx }) => {
    await assertLeadAccessById(input.consultationId, ctx.user);
    const actorId = ctx.user?.openId ?? "agent";
    const actorName = ctx.user?.name ?? ctx.user?.email ?? "상담원";
    return await prepareSmsTemplate({
      consultationId: input.consultationId,
      templateType: input.templateType as SmsTemplateType,
      actorId,
      actorName,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
    });
  });

export const crmDispatcherRouter = router({
  autoAssign: firebaseAgentProcedure
    .input(
      z.object({
        consultationId: z.string().min(1),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const lead = await assertLeadAccessById(input.consultationId, ctx.user);
      const branchId = lead.branchId;
      if (!branchId || typeof branchId !== "string" || !branchId.trim()) {
        throw new TRPCError({ code: "FORBIDDEN", message: "상담 건에 소속 지점이 지정되어 있지 않습니다." });
      }

      if (lead.assigneeId || (lead as any).assignedToUserId) {
        throw new TRPCError({ code: "CONFLICT", message: "이미 담당자가 배정된 상담입니다." });
      }

      const existingLock = (lead as any).lockedBy;
      if (existingLock && (await isConsultationLockEnabled())) {
        const lockedTime = existingLock.lockedAt?.toMillis ? existingLock.lockedAt.toMillis() : new Date(existingLock.lockedAt).getTime();
        if ((Date.now() - lockedTime) / (1000 * 60) < 15) {
          throw new TRPCError({ code: "CONFLICT", message: "현재 다른 상담원이 선점 중인 상담입니다." });
        }
      }

      const result = await dispatchNextAvailableAgent(branchId, input.consultationId);
      return { success: true, ...result };
    }),

  prepareSmsTemplate: prepareSmsProcedure,
});
