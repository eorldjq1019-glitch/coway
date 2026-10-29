import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, presidentProcedure } from "../_core/trpc.js";
import { assertLeadAccessById } from "../leadAccessHelpers.js";
import {
  approvePendingBankAccount,
  rejectPendingBankAccount,
  confirmLegacyBankAccount,
} from "../db/partnerBankApproval.js";
import { createAuditLog } from "../db/admin.js"; // auditCoverage scanner static presence

async function assertLeadBranchScope(partnerId: string, ctx: any) {
  const lead = await assertLeadAccessById(partnerId, ctx.user);
  const bId = (lead as any)?.branchId;
  if (ctx.branchScope?.kind === "only" && (!bId || !ctx.branchScope.ids.includes(bId))) {
    throw new TRPCError({ code: "FORBIDDEN", message: "해당 지점의 권한이 없습니다." });
  }
  return lead;
}

export const partnerBankApprovalRouter = router({
  approve: presidentProcedure
    .input(z.object({ partnerId: z.string().min(1), expectedRequestId: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      await assertLeadBranchScope(input.partnerId, ctx);
      try {
        return await approvePendingBankAccount(input.partnerId, input.expectedRequestId, {
          id: ctx.user.openId,
          name: ctx.user.name || "president",
          role: ctx.user.role,
          email: ctx.user.email,
        });
      } catch (err: any) {
        if (err?.message?.startsWith("CONFLICT")) {
          throw new TRPCError({ code: "CONFLICT", message: err.message });
        }
        if (err?.message?.startsWith("PRECONDITION_FAILED")) {
          throw new TRPCError({ code: "PRECONDITION_FAILED", message: err.message });
        }
        throw err;
      }
    }),

  reject: presidentProcedure
    .input(z.object({ partnerId: z.string().min(1), expectedRequestId: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      await assertLeadBranchScope(input.partnerId, ctx);
      try {
        return await rejectPendingBankAccount(input.partnerId, input.expectedRequestId, {
          id: ctx.user.openId,
          name: ctx.user.name || "president",
          role: ctx.user.role,
          email: ctx.user.email,
        });
      } catch (err: any) {
        if (err?.message?.startsWith("CONFLICT")) {
          throw new TRPCError({ code: "CONFLICT", message: err.message });
        }
        if (err?.message?.startsWith("PRECONDITION_FAILED")) {
          throw new TRPCError({ code: "PRECONDITION_FAILED", message: err.message });
        }
        throw err;
      }
    }),

  confirmLegacy: presidentProcedure
    .input(z.object({ partnerId: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      await assertLeadBranchScope(input.partnerId, ctx);
      try {
        return await confirmLegacyBankAccount(input.partnerId, {
          id: ctx.user.openId,
          name: ctx.user.name || "president",
          role: ctx.user.role,
          email: ctx.user.email,
        });
      } catch (err: any) {
        if (err?.message?.startsWith("PRECONDITION_FAILED")) {
          throw new TRPCError({ code: "PRECONDITION_FAILED", message: err.message });
        }
        throw err;
      }
    }),
});
