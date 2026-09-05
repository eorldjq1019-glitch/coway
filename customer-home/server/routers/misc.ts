import { z } from "zod";
import { COOKIE_NAME } from "../../shared/const.js";
import { getSessionCookieOptions } from "../_core/cookies.js";
import { firebaseAdminProcedure, publicProcedure, router } from "../_core/trpc.js";
import { createMarkerClick, getMarkerClickStats } from "../db.js";
import { assertRateLimit } from "../rateLimit.js";

export const authRouter = router({
  me: publicProcedure.query((opts) => {
    if (!opts.ctx.user) return null;
    const user = opts.ctx.user;
    const mfaVerified = Boolean((user as any)?.mfaVerified);
    const mfaEnabled = Boolean((user as any)?.mfa?.enabled ?? (user as any)?.mfaEnabled);
    const isManagerPlus = ["manager", "president", "developer", "super_admin"].includes(user.role);
    const mfaSetupRequired = isManagerPlus && !mfaEnabled;
    return {
      ...user,
      mfaSetupRequired,
      mfaEnabled,
      mfaVerified,
    };
  }),
  logout: publicProcedure.mutation(({ ctx }) => {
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
