import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, presidentProcedure } from "../_core/trpc.js";
import { createAuditLog, getUserByOpenId } from "../db.js";
import { listLocks, unlock, forgetPwLockCache } from "../authLock.js";
import { getAuthClient } from "./admin.js";

export const authLocksRouter = router({
  list: presidentProcedure.query(async () => {
    const rawLocks = await listLocks();
    return await Promise.all(
      rawLocks.map(async (lock) => {
        let name: string | null = null;
        let email: string | null = null;
        if (lock.openId) {
          const u = await getUserByOpenId(lock.openId);
          if (u) {
            name = (u as any).name ?? null;
            email = (u as any).email ?? null;
          }
        }
        return {
          id: lock.id,
          kind: lock.kind,
          stage: lock.stage,
          lockedUntil: lock.lockedUntil,
          active: lock.stage >= 4 || (lock.lockedUntil != null && lock.lockedUntil > Date.now()),
          updatedAt: lock.updatedAt,
          name,
          email,
          emailMasked: lock.emailMasked,
        };
      })
    );
  }),

  unlock: presidentProcedure
    .input(z.object({ id: z.string().regex(/^(otp|pw)_[a-f0-9]{64}$/) }))
    .mutation(async ({ ctx, input }) => {
      const prev = await unlock(input.id);
      if (!prev) throw new TRPCError({ code: "NOT_FOUND", message: "잠금 기록이 없습니다." });
      forgetPwLockCache(input.id);
      let reenabled = false;
      if (prev.kind === "pw" && prev.openId) {
        const u = await getUserByOpenId(prev.openId);
        if (u && u.role !== "resigned" && u.role !== "revoked") {
          await (await getAuthClient()).updateUser(prev.openId, { disabled: false });
          reenabled = true;
        }
      }
      await createAuditLog({
        actorId: ctx.user.openId,
        actorEmail: ctx.user.email ?? null,
        action: "auth_unlock",
        entityType: "authLock",
        entityId: input.id,
        beforeJson: { kind: prev.kind, stage: prev.stage, ...(prev.kind === "pw" ? { reenabled } : {}) },
      });
      return { success: true };
    }),
});
