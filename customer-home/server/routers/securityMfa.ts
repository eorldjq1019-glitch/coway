import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, firebaseAuthedProcedure } from "../_core/trpc.js";
import { generateTotpSecret, generateBackupCodes } from "../_core/mfa.js";
import { disableUserMfa, regenerateBackupCodesAtomic, logMfaAudit, verifyAndConsumeMfaTokenAtomic } from "../db/userMfa.js";
import { confirmPendingMfaAtomic, startReenrollmentAtomic, type MfaSlot } from "../db/authSecrets.js";
import { encryptSensitiveData } from "../_core/sensitiveEnvelope.js";
import QRCode from "qrcode";
import { assertRateLimit } from "../rateLimit.js";
import { getSessionCookieOptions } from "../_core/cookies.js";
import { sdk } from "../_core/sdk.js";
import { COOKIE_NAME } from "../../shared/const.js";
import { canResetMfa, ROLE_RANK, normalizeRole } from "../_core/roles.js";
import { getUserByOpenId, bumpSessionVersion } from "../db/admin.users.js";
import { MFA_REQUIRED_ROLES } from "../../shared/roles.js";
import { withOtpLock } from "../authLock.js";

// Audit logs for MFA mutations are recorded via logMfaAudit -> createAuditLog in db/userMfa.ts

export type MfaAuditLogger = typeof logMfaAudit;
let mfaAuditLogger: MfaAuditLogger = logMfaAudit;
export function setMfaAuditLoggerForTests(fn: MfaAuditLogger) { mfaAuditLogger = fn; }
export function resetMfaAuditLoggerForTests() { mfaAuditLogger = logMfaAudit; }

let userLookupFn = getUserByOpenId;
export function setUserLookupForTests(fn: typeof getUserByOpenId) { userLookupFn = fn; }
export function resetUserLookupForTests() { userLookupFn = getUserByOpenId; }

export function getClientIp(req: any): string {
  const fwd = req?.headers?.["x-forwarded-for"];
  return (typeof fwd === "string" ? fwd.split(",")[0]?.trim() : null) || req?.ip || req?.socket?.remoteAddress || "127.0.0.1";
}

function makeOtpLockHooks(openId: string, email?: string | null) {
  return {
    onLocked: async (stage: number) => {
      await mfaAuditLogger({
        actorId: openId, actorEmail: email ?? null,
        action: "auth_lock", entityType: "user", entityId: openId,
        afterJson: { kind: "otp", stage },
      });
      if (stage === 4) await bumpSessionVersion(openId);
    },
  };
}

export const securityMfaRouter = router({
  enroll: router({
    start: firebaseAuthedProcedure
      .input(z.object({ currentToken: z.string().optional() }).optional())
      .mutation(async ({ ctx, input }) => {
        const role = ctx.user?.role;
        if (!role || !(MFA_REQUIRED_ROLES as readonly string[]).includes(role)) {
          throw new TRPCError({ code: "FORBIDDEN", message: "직원 계정만 2단계 인증을 등록할 수 있습니다." });
        }
        const ip = getClientIp(ctx.req);
        await assertRateLimit(`mfa:enroll:${ctx.user.openId}`, { maxRequests: 5, windowMs: 5 * 60 * 1000 });
        await assertRateLimit(`mfa:ip:${ip}`, { maxRequests: 20, windowMs: 5 * 60 * 1000 });

        const issuer = "Coway 관리자";
        const label = ctx.user.email || ctx.user.openId;
        const { secret, otpauthUrl } = generateTotpSecret(label, issuer);
        const { backupCodes, hashedBackupCodes } = generateBackupCodes(8);
        const rawQrSvg = await QRCode.toString(otpauthUrl, { type: "svg", margin: 1 });
        const qrSvg = rawQrSvg && rawQrSvg.length <= 8192 ? rawQrSvg : null;

        const enc = encryptSensitiveData(secret), now = new Date();
        const slot: MfaSlot = {
          secretEnc: { cipherText: enc.cipherText, iv: enc.iv, authTag: enc.authTag, last4: enc.last4 },
          backupCodeHashes: hashedBackupCodes,
          createdAt: now,
        };

        const hasCurrentToken = Boolean(input?.currentToken && input.currentToken.trim());
        const { reenroll } = hasCurrentToken
          ? await withOtpLock(
              ctx.user.openId,
              () => startReenrollmentAtomic(ctx.user.openId, input?.currentToken, slot),
              makeOtpLockHooks(ctx.user.openId, ctx.user.email)
            )
          : await startReenrollmentAtomic(ctx.user.openId, input?.currentToken, slot);
        if (reenroll) {
          await mfaAuditLogger({ actorId: ctx.user.openId, actorEmail: ctx.user.email ?? null, action: "mfa_reenroll", entityType: "user", entityId: ctx.user.openId });
        }
        await mfaAuditLogger({ actorId: ctx.user.openId, actorEmail: ctx.user.email ?? null, action: "mfa_enroll_start", entityType: "user", entityId: ctx.user.openId });
        return { secret, otpauthUrl, backupCodes, qrSvg };
      }),

    confirm: firebaseAuthedProcedure
      .input(z.object({ token: z.string().length(6) }))
      .mutation(async ({ ctx, input }) => {
        const ip = getClientIp(ctx.req);
        await assertRateLimit(`mfa:enroll:${ctx.user.openId}`, { maxRequests: 5, windowMs: 5 * 60 * 1000 });
        await assertRateLimit(`mfa:ip:${ip}`, { maxRequests: 20, windowMs: 5 * 60 * 1000 });

        await confirmPendingMfaAtomic(ctx.user.openId, input.token);

        const sessionToken = await sdk.createSessionToken(ctx.user.openId, {
          name: ctx.user.name || undefined,
          mfaVerifiedAt: Date.now(),
          ua: (ctx.req.headers["user-agent"] as string) || undefined,
          ip,
        });
        if (ctx.res?.cookie) ctx.res.cookie(COOKIE_NAME, sessionToken, getSessionCookieOptions(ctx.req));
        await mfaAuditLogger({ actorId: ctx.user.openId, actorEmail: ctx.user.email ?? null, action: "mfa_enrolled", entityType: "user", entityId: ctx.user.openId });
        return { success: true };
      }),
  }),

  challenge: router({
    verify: firebaseAuthedProcedure
      .input(z.object({ token: z.string().min(6) }))
      .mutation(async ({ ctx, input }) => {
        const ip = getClientIp(ctx.req);
        await assertRateLimit(`mfa:challenge:${ctx.user.openId}`, { maxRequests: 5, windowMs: 5 * 60 * 1000 });
        await assertRateLimit(`mfa:ip:${ip}`, { maxRequests: 20, windowMs: 5 * 60 * 1000 });

        const { usedBackup, remainingCodesCount } = await withOtpLock(
          ctx.user.openId,
          () => verifyAndConsumeMfaTokenAtomic(ctx.user.openId, input.token),
          makeOtpLockHooks(ctx.user.openId, ctx.user.email)
        );
        if (usedBackup) {
          await mfaAuditLogger({ actorId: ctx.user.openId, actorEmail: ctx.user.email ?? null, action: "mfa_backup_used", entityType: "user", entityId: ctx.user.openId, afterJson: { remainingCount: remainingCodesCount } });
        }
        const sessionToken = await sdk.createSessionToken(ctx.user.openId, {
          name: ctx.user.name || undefined,
          mfaVerifiedAt: Date.now(),
          ua: (ctx.req.headers["user-agent"] as string) || undefined,
          ip,
        });
        if (ctx.res?.cookie) ctx.res.cookie(COOKIE_NAME, sessionToken, getSessionCookieOptions(ctx.req));
        await mfaAuditLogger({ actorId: ctx.user.openId, actorEmail: ctx.user.email ?? null, action: "mfa_auth_success", entityType: "user", entityId: ctx.user.openId, entityLabel: ctx.user?.email ?? undefined });
        return { success: true, backupCodeUsed: usedBackup, backupCodesRemaining: remainingCodesCount, remainingBackupCodes: remainingCodesCount };
      }),
  }),

  regenerateBackupCodes: firebaseAuthedProcedure
    .input(z.object({ token: z.string().optional(), currentToken: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const token = (input.token || input.currentToken || "").trim();
      if (!token) throw new TRPCError({ code: "BAD_REQUEST", message: "인증번호를 입력해주세요." });
      const ip = getClientIp(ctx.req);
      await assertRateLimit(`mfa:regen:${ctx.user.openId}`, { maxRequests: 5, windowMs: 5 * 60 * 1000 });
      await assertRateLimit(`mfa:ip:${ip}`, { maxRequests: 20, windowMs: 5 * 60 * 1000 });
      const { backupCodes, hashedBackupCodes } = generateBackupCodes(8);
      await withOtpLock(
        ctx.user.openId,
        () => regenerateBackupCodesAtomic(ctx.user.openId, token, hashedBackupCodes),
        makeOtpLockHooks(ctx.user.openId, ctx.user.email)
      );
      await mfaAuditLogger({ actorId: ctx.user.openId, actorEmail: ctx.user.email ?? null, action: "mfa_backup_regenerated", entityType: "user", entityId: ctx.user.openId, afterJson: { count: 8 } });
      return { success: true, backupCodes };
    }),

  disable: firebaseAuthedProcedure
    .input(z.object({ targetOpenId: z.string(), reason: z.string().min(5) }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.openId === input.targetOpenId) throw new TRPCError({ code: "BAD_REQUEST", message: "본인의 MFA는 직접 비활성화할 수 없습니다." });
      const targetUser = await userLookupFn(input.targetOpenId);
      if (!targetUser) throw new TRPCError({ code: "NOT_FOUND", message: "대상 사용자를 찾을 수 없습니다." });
      if (!canResetMfa(ctx.user as any, targetUser as any)) throw new TRPCError({ code: "FORBIDDEN", message: "MFA를 재설정할 권한이 없습니다." });
      const callerRole = normalizeRole(ctx.user.role), targetRole = normalizeRole(targetUser.role);
      if (callerRole === "super_admin" && targetRole === "super_admin") {
        throw new TRPCError({ code: "FORBIDDEN", message: "최고 관리자(super_admin)의 MFA는 초기화할 수 없습니다." });
      }
      if (callerRole === "president" && (ROLE_RANK[targetRole] ?? 0) > (ROLE_RANK.manager ?? 2)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "대표(president)는 팀장(manager) 이하 권한의 MFA만 초기화할 수 있습니다." });
      }
      if (ctx.mfaVerified !== true) {
        throw new TRPCError({ code: "FORBIDDEN", message: "2단계 인증(MFA)이 필요합니다." });
      }
      await disableUserMfa(input.targetOpenId);
      await bumpSessionVersion(input.targetOpenId);
      await mfaAuditLogger({
        actorId: ctx.user.openId, actorEmail: ctx.user.email ?? null,
        action: "mfa_reset", entityType: "user", entityId: input.targetOpenId,
        beforeJson: { reason: input.reason, actorRole: ctx.user.role },
        afterJson: { sessionRevoked: true },
      });
      return { success: true };
    }),
});
