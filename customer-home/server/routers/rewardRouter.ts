import { z } from "zod";
import { router, agentProcedure, managerProcedure } from "../_core/trpc.js";
import { captureServerError } from "../_core/monitoring.js";
import { createAuditLog } from "../db.js";
import { assertLeadAccessById, resolveBranchScope } from "../leadAccessHelpers.js";
import { normalizeContractNo, contractNoLast4 } from "../../shared/rewardContractNo.js";
import {
  requestReward,
  approveReward,
  rejectReward,
  cancelReward,
} from "../db/rewardLedger.js";
import {
  listPendingRewards,
  getRewardForLead,
} from "../db/rewardLedgerRead.js";

export const rewardRouter = router({
  request: agentProcedure
    .input(z.object({
      consultationId: z.string().min(1),
      contractNo: z.string().min(1).max(60),
      contractDate: z.string(),
      requestedTrack: z.enum(["contract", "referral"]).optional(),
      trackReason: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      await assertLeadAccessById(input.consultationId, ctx.user);
      const res = await requestReward({
        consultationId: input.consultationId,
        contractNoRaw: input.contractNo,
        contractDate: input.contractDate,
        actorId: ctx.user.openId || ctx.user.id,
        requestedTrack: input.requestedTrack,
        trackReason: input.trackReason,
      });
      const normalized = normalizeContractNo(input.contractNo);
      const last4 = normalized ? contractNoLast4(normalized) : "";
      createAuditLog({
        action: "reward.request",
        actorId: ctx.user.openId || ctx.user.id,
        actorEmail: ctx.user.email ?? null,
        entityType: "consultation",
        entityId: input.consultationId,
        afterJson: {
          contractNoLast4: last4,
          contractDate: input.contractDate,
          rewardStatus: res.rewardStatus,
          requestedTrack: input.requestedTrack ?? "referral",
        },
      }).catch((e) => captureServerError(e, { stage: "reward.request.audit" }));
      return res;
    }),

  approve: managerProcedure
    .input(z.object({
      consultationId: z.string().min(1),
      track: z.enum(["contract", "referral"]),
      contractItems: z.array(
        z.object({
          productId: z.string().min(1).max(64),
          qty: z.number().int().min(1).max(20),
        })
      ).max(20).optional(),
      quoteRevision: z.number().int().min(0).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      await assertLeadAccessById(input.consultationId, ctx.user);
      const res = await approveReward({
        consultationId: input.consultationId,
        actorId: ctx.user.openId || ctx.user.id,
        actorRole: ctx.user.role,
        track: input.track,
        contractItems: input.contractItems,
        quoteRevision: input.quoteRevision,
      });
      createAuditLog({
        action: "reward.approve",
        actorId: ctx.user.openId || ctx.user.id,
        actorEmail: ctx.user.email ?? null,
        entityType: "consultation",
        entityId: input.consultationId,
        afterJson: {
          rewardStatus: res.rewardStatus,
          rewardPayableMonth: res.rewardPayableMonth,
          track: input.track,
          requestedTrack: res.requestedTrack ?? null,
          pricingMode: res.pricingMode ?? null,
          quoteRevision: input.quoteRevision ?? null,
        },
      }).catch((e) => captureServerError(e, { stage: "reward.approve.audit" }));
      return res;
    }),

  reject: managerProcedure
    .input(z.object({
      consultationId: z.string().min(1),
      reason: z.string(),
    }))
    .mutation(async ({ input, ctx }) => {
      await assertLeadAccessById(input.consultationId, ctx.user);
      const res = await rejectReward({
        consultationId: input.consultationId,
        actorId: ctx.user.openId || ctx.user.id,
        reason: input.reason,
      });
      createAuditLog({
        action: "reward.reject",
        actorId: ctx.user.openId || ctx.user.id,
        actorEmail: ctx.user.email ?? null,
        entityType: "consultation",
        entityId: input.consultationId,
        afterJson: { reason: input.reason },
      }).catch((e) => captureServerError(e, { stage: "reward.reject.audit" }));
      return res;
    }),

  cancel: managerProcedure
    .input(z.object({
      consultationId: z.string().min(1),
      reason: z.string(),
    }))
    .mutation(async ({ input, ctx }) => {
      await assertLeadAccessById(input.consultationId, ctx.user);
      const res = await cancelReward({
        consultationId: input.consultationId,
        actorId: ctx.user.openId || ctx.user.id,
        reason: input.reason,
      });
      createAuditLog({
        action: "reward.cancel",
        actorId: ctx.user.openId || ctx.user.id,
        actorEmail: ctx.user.email ?? null,
        entityType: "consultation",
        entityId: input.consultationId,
        afterJson: { reason: input.reason },
      }).catch((e) => captureServerError(e, { stage: "reward.cancel.audit" }));
      return res;
    }),

  listPending: managerProcedure
    .query(async ({ ctx }) => {
      const scope = resolveBranchScope(ctx.user);
      return listPendingRewards(scope.kind === "only" ? scope.branchId : undefined);
    }),

  getForLead: agentProcedure
    .input(z.object({
      consultationId: z.string().min(1),
    }))
    .query(async ({ input, ctx }) => {
      const lead = await assertLeadAccessById(input.consultationId, ctx.user);
      return getRewardForLead(lead);
    }),
});
