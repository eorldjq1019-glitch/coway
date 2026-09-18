import { z } from "zod";
import { COOKIE_NAME, UNAUTHED_ERR_MSG } from "../../shared/const.js";
import { getSessionCookieOptions } from "../_core/cookies.js";
import { firebaseAdminProcedure, publicProcedure, router } from "../_core/trpc.js";
import { TRPCError } from "@trpc/server";
import { createMarkerClick, getMarkerClickStats, bumpSessionVersion } from "../db.js";
import { assertRateLimit } from "../rateLimit.js";
import { resolveFirebaseUser } from "../_core/firebaseAuth.js";
import { getUserMfa } from "../db/userMfa.js";
import { parse as parseCookieHeader } from "cookie";
import { sdk, validateSessionLiveness, isMfaFresh } from "../_core/sdk.js";
import { ENV, isTest } from "../_core/env.js";

export const authRouter = router({
  me: publicProcedure.query(async (opts) => {
    let user = opts.ctx.user;
    if (!user && opts.ctx.req) {
      try {
        user = await resolveFirebaseUser(opts.ctx.req);
      } catch {
        user = null;
      }
    }
    if (!user) return null;

    const mfaRecord = await getUserMfa(user.openId);
    const mfaEnabled = Boolean(mfaRecord?.enabled ?? (user as any)?.mfa?.enabled ?? (user as any)?.mfaEnabled);
    const isManagerPlus = ["manager", "president", "super_admin"].includes(user.role);
    const mfaEnforced = ENV.mfaEnforce === "true" || (ENV.mfaEnforce !== "false" && !isTest()) || (isTest() && opts.ctx.req?.headers?.["x-test-enforce-mfa"] === "true");
    const mfaSetupRequired = isManagerPlus && !mfaEnabled;
    const backupCodesRemaining = mfaRecord?.backupCodeHashes
      ? mfaRecord.backupCodeHashes.length
      : ((user as any)?.mfa?.backupCodeHashes?.length ?? 0);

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

export const analyticsRouter = router({
  markerClick: publicProcedure
    .input(
      z.object({
        productId: z.string().min(1).max(96),
        sceneId: z.string().min(1).max(64),
        sessionId: z.string().min(8).max(128),
      })
    )
    .mutation(async ({ input }) => {
      await assertRateLimit(`markerClick:${input.sessionId}`, { maxRequests: 60, windowMs: 60 * 1000 });
      await createMarkerClick(input);
      return { success: true } as const;
    }),
  markerStats: firebaseAdminProcedure
    .input(z.object({ period: z.enum(["day", "week", "month"]).default("week") }))
    .query(({ input }) => getMarkerClickStats(input.period)),
});
