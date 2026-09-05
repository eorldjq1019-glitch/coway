import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, firebaseAuthedProcedure } from "../_core/trpc.js";
import {
  generateTotpSecret,
  generateBackupCodes,
  verifyTotpToken,
  verifyAndConsumeBackupCode,
} from "../_core/mfa.js";
import {
  getUserMfa,
  saveUserMfaEnrollment,
  confirmUserMfa,
  consumeUserBackupCode,
  disableUserMfa,
  getDecryptedMfaSecret,
} from "../db/userMfa.js";
import { assertRateLimit } from "../rateLimit.js";
import { createAuditLog } from "../db.js";
import { getSessionCookieOptions } from "../_core/cookies.js";
import { isTest } from "../_core/env.js";

const ADMIN_ROLES = ["manager", "president", "developer", "super_admin"];

export const securityMfaRouter = router({
  enroll: router({
    start: firebaseAuthedProcedure.mutation(async ({ ctx }) => {
      const role = ctx.user?.role;
      if (!role || !ADMIN_ROLES.includes(role)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "관리자만 MFA를 등록할 수 있습니다." });
      }
      await assertRateLimit(`mfa:${ctx.user.openId}`, { maxRequests: 5, windowMs: 5 * 60 * 1000 });

      const { secret, otpauthUrl } = generateTotpSecret(
        ctx.user.email || ctx.user.openId,
        "Coway Platform"
      );
      const { backupCodes, hashedBackupCodes } = generateBackupCodes(8);

      await saveUserMfaEnrollment(ctx.user.openId, secret, hashedBackupCodes);

      return {
        secret,
        otpauthUrl,
        backupCodes,
      };
    }),

    confirm: firebaseAuthedProcedure
      .input(z.object({ token: z.string().length(6) }))
      .mutation(async ({ ctx, input }) => {
        await assertRateLimit(`mfa:${ctx.user.openId}`, { maxRequests: 5, windowMs: 5 * 60 * 1000 });

        const mfa = await getUserMfa(ctx.user.openId);
        if (!mfa) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "MFA 등록 정보를 찾을 수 없습니다." });
        }

        const secret = getDecryptedMfaSecret(mfa);
        const valid = verifyTotpToken(input.token, secret);
        if (!valid) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "인증번호가 일치하지 않습니다." });
        }

        await confirmUserMfa(ctx.user.openId);

        if (ctx.res?.cookie) {
          ctx.res.cookie("mfa_verified", "true", getSessionCookieOptions(ctx.req));
        }

        if (!isTest()) {
          await createAuditLog({
            actorId: ctx.user.openId,
            actorEmail: ctx.user.email ?? null,
            action: "mfa_enrolled",
            entityType: "user",
            entityId: ctx.user.openId,
          }).catch((err) => {
            console.warn("[securityMfa] audit log failed:", err);
          });
        }

        return { success: true };
      }),
  }),

  challenge: router({
    verify: firebaseAuthedProcedure
      .input(z.object({ token: z.string().min(6) }))
      .mutation(async ({ ctx, input }) => {
        await assertRateLimit(`mfa:${ctx.user.openId}`, { maxRequests: 5, windowMs: 5 * 60 * 1000 });

        const mfa = await getUserMfa(ctx.user.openId);
        if (!mfa || !mfa.enabled) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "MFA가 활성화되어 있지 않습니다." });
        }

        const secret = getDecryptedMfaSecret(mfa);
        let ok = false;

        const cleanToken = input.token.trim();
        if (/^\d{6}$/.test(cleanToken)) {
          ok = verifyTotpToken(cleanToken, secret);
        }

        if (!ok) {
          const { valid, remainingHashedCodes } = verifyAndConsumeBackupCode(
            cleanToken,
            mfa.backupCodeHashes
          );
          if (valid) {
            ok = true;
            await consumeUserBackupCode(ctx.user.openId, remainingHashedCodes);
          }
        }

        if (!ok) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "인증번호 또는 백업 코드가 일치하지 않습니다.",
          });
        }

        if (ctx.res?.cookie) {
          ctx.res.cookie("mfa_verified", "true", getSessionCookieOptions(ctx.req));
        }

        if (!isTest()) {
          await createAuditLog({
            actorId: ctx.user.openId,
            actorEmail: ctx.user.email ?? null,
            action: "mfa_verified",
            entityType: "user",
            entityId: ctx.user.openId,
          }).catch((err) => {
            console.warn("[securityMfa] audit log failed:", err);
          });
        }

        return { success: true };
      }),
  }),

  disable: firebaseAuthedProcedure
    .input(z.object({ targetOpenId: z.string(), reason: z.string().min(5) }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "super_admin") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "최고관리자만 다른 관리자의 MFA를 재설정할 수 있습니다.",
        });
      }
      if (ctx.user.openId === input.targetOpenId) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "본인의 MFA는 직접 비활성화할 수 없습니다.",
        });
      }

      await disableUserMfa(input.targetOpenId);

      if (!isTest()) {
        await createAuditLog({
          actorId: ctx.user.openId,
          actorEmail: ctx.user.email ?? null,
          action: "mfa_reset",
          entityType: "user",
          entityId: input.targetOpenId,
          beforeJson: { reason: input.reason },
        }).catch((err) => {
          console.warn("[securityMfa] audit log failed:", err);
        });
      }

      return { success: true };
    }),
});
