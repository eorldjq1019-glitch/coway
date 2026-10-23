import { COOKIE_NAME, UNAUTHED_ERR_MSG } from "../../shared/const.js";
import { isMfaRequiredRole } from "../../shared/roles.js";
import { getSessionCookieOptions } from "../_core/cookies.js";
import { publicProcedure, router } from "../_core/trpc.js";
import { TRPCError } from "@trpc/server";
import { bumpSessionVersion } from "../db.js";
import { resolveFirebaseUser } from "../_core/firebaseAuth.js";
import { sanitizeUserRecord } from "../db/authSecrets.js";
import { parse as parseCookieHeader } from "cookie";
import { sdk, validateSessionLiveness, isMfaFresh } from "../_core/sdk.js";
import { ENV, isTest } from "../_core/env.js";
import { menuGrantsForRole } from "../db/roleMenuPerms.js";

export const authRouter = router({
  me: publicProcedure.query(async (opts) => {
    let user = opts.ctx.user;
    let sessionExpired = false;
    if (!user && opts.ctx.req) {
      try {
        user = await resolveFirebaseUser(opts.ctx.req);
      } catch (err) {
        if (err instanceof TRPCError && err.code === "UNAUTHORIZED") {
          sessionExpired = true;
        } else {
          throw err;
        }
        user = null;
      }
    }
    if (sessionExpired) {
      return { authState: "session_expired" as const };
    }
    if (!user) return null;

    user = sanitizeUserRecord(user);
    const mfaEnabled = Boolean((user as any).mfaEnabled);
    const isManagerPlus = isMfaRequiredRole(user.role);
    const mfaEnforced = ENV.mfaEnforce === "true" || (ENV.mfaEnforce !== "false" && !isTest()) || (isTest() && opts.ctx.req?.headers?.["x-test-enforce-mfa"] === "true");
    const mfaSetupRequired = isManagerPlus && !mfaEnabled;
    const backupCodesRemaining: number | null = typeof (user as any).mfaBackupRemaining === "number" ? (user as any).mfaBackupRemaining : (mfaEnabled ? null : 0);



    let mfaVerified = false;
    const cookieHeader = opts.ctx.req?.headers?.cookie;
    let sessionToken: string | null = cookieHeader ? parseCookieHeader(cookieHeader)[COOKIE_NAME] || null : null;
    if (!sessionToken && typeof opts.ctx.req?.headers?.authorization === "string" && opts.ctx.req.headers.authorization.startsWith("Bearer ")) {
      const candidate = opts.ctx.req.headers.authorization.slice(7).trim();
      const verified = await sdk.verifySession(candidate);
      if (verified) sessionToken = candidate;
    }
    if (sessionToken) {
      const session = await sdk.verifySession(sessionToken);
      if (session && session.mfaVerifiedAt && session.sub === user.openId) {
        const isLive = await validateSessionLiveness(session, user);
        if (isLive && isMfaFresh(session)) mfaVerified = true;
      }
    } else if (Boolean((user as any)?.mfaVerified)) {
      mfaVerified = true;
    }

    return {
      authState: "ok" as const,
      id: user.id || user.openId,
      openId: user.openId,
      email: user.email ?? null,
      name: user.name ?? null,
      role: user.role ?? "pending",
      avatarUrl: (user as any).avatarUrl ?? null,
      createdAt: user.createdAt ?? null,
      mfaEnabled,
      mfaVerified,
      mfaSetupRequired,
      mfaEnforced,
      backupCodesRemaining,
      menuGrants: await menuGrantsForRole(user.role ?? "pending"),
    };
  }),
  logout: publicProcedure.mutation(async ({ ctx }) => {
    let user = ctx.user;
    if (!user && ctx.req) {
      user = await resolveFirebaseUser(ctx.req);
    }
    if (!user?.openId) {
      throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
    }
    try { await bumpSessionVersion(user.openId); } catch (e) { if (!(e instanceof TRPCError && e.code === "NOT_FOUND")) throw e; }
    const cookieOptions = getSessionCookieOptions(ctx.req);
    ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
    return { success: true } as const;
  }),
});
