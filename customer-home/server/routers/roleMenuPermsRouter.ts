import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, presidentProcedure } from "../_core/trpc.js";
import {
  getRoleMenuGrants,
  saveRoleMenuGrants,
} from "../db/roleMenuPerms.js";

const fieldRolePermsSchema = z.object({
  agent: z.boolean(),
  manager: z.boolean(),
  branch_manager: z.boolean(),
});

const grantsInputSchema = z.object({
  dashboard: fieldRolePermsSchema,
  inbox: fieldRolePermsSchema,
  customers: fieldRolePermsSchema,
  insights: fieldRolePermsSchema,
  storeSite: fieldRolePermsSchema,
  products: fieldRolePermsSchema,
  growth: fieldRolePermsSchema,
  partnerLeads: fieldRolePermsSchema,
  partnerReferrals: fieldRolePermsSchema,
  partnerHub: fieldRolePermsSchema,
  overview: fieldRolePermsSchema,
  branches: fieldRolePermsSchema,
  approvals: fieldRolePermsSchema,
  system: fieldRolePermsSchema,
  pricingRules: fieldRolePermsSchema,
  legal: fieldRolePermsSchema,
  marketingConsents: fieldRolePermsSchema,
  auditLogs: fieldRolePermsSchema,
});

export const roleMenuPermsRouter = router({
  get: presidentProcedure.query(async () => {
    return await getRoleMenuGrants({ bypassCache: true });
  }),

  save: presidentProcedure
    .input(
      z.object({
        grants: grantsInputSchema,
        expectedVersion: z.number().int().min(0),
      })
    )
    .mutation(async ({ input, ctx }) => {
      // createAuditLog is performed atomically inside saveRoleMenuGrants via txAuditLog
      const current = await getRoleMenuGrants({ bypassCache: true });
      if (current.degraded) {
        throw new TRPCError({
          code: "SERVICE_UNAVAILABLE",
          message: "현재 저장소 상태가 저하(degraded)되어 권한표를 저장할 수 없습니다.",
        });
      }

      const res = await saveRoleMenuGrants({
        grants: input.grants,
        expectedVersion: input.expectedVersion,
        actorId: ctx.user.openId,
        actorEmail: ctx.user.email ?? null,
      });

      return { version: res.version };
    }),
});
