import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context.js";
import { getBearerToken, verifyFirebaseIdToken } from "../firebaseToken.js";
import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG, COOKIE_NAME, MFA_VERIFIED_MAX_AGE_MS } from "../../shared/const.js";
import { getUserByOpenId, upsertUser, createAuditLog, type User } from "../db.js";
import { ENV, isTest } from "./env.js";
import { isOwnerClaims } from "./roles.js";
import { ymdKst } from "../../shared/kst.js";
import { captureServerError } from "./monitoring.js";
import { parse as parseCookieHeader } from "cookie";
import { sdk, validateSessionLiveness } from "./sdk.js";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
});

export const router = t.router;
export const publicProcedure = t.procedure;

const requireUser = t.middleware(async ({ ctx, next }) => {
  if (!ctx.user) throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  return next({ ctx: { ...ctx, user: ctx.user } });
});

export const protectedProcedure = t.procedure.use(requireUser);

const requireFirebaseUser = t.middleware(async opts => {
  if (isTest() && opts.ctx.user && opts.ctx.req?.headers?.["x-test-enforce-mfa"] !== "true") {
    return opts.next({ ctx: { ...opts.ctx, user: opts.ctx.user } });
  }
  let user: User | null | undefined = (isTest() && opts.ctx.user) ? opts.ctx.user : null;
  if (!user) {
    const token = getBearerToken(opts.ctx.req);
    if (!token) throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
    try {
      const claims = await verifyFirebaseIdToken(token);
      const openId = (claims.user_id || claims.sub) as string | undefined;
      if (!openId) throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });

      user = await getUserByOpenId(openId);
      const userName = (claims.name as string | undefined) ?? null;
      const isOwner = isOwnerClaims(claims, openId);

      if (!user) {
        await upsertUser({ openId, email: claims.email ?? null, name: userName, ...(isOwner ? { role: "super_admin" } : {}), lastSignedIn: new Date() });
        user = await getUserByOpenId(openId);
        if (isOwner) {
          await createAuditLog({ actorId: openId, actorEmail: claims.email ?? undefined, action: "owner.auto_promoted", entityType: "user", entityId: openId, afterJson: { role: "super_admin", autoPromoted: true } }).catch((e) => { captureServerError(e, { stage: "owner.auto_promoted.audit" }); });
        }
      } else if (isOwner && user.role !== "super_admin") {
        await upsertUser({ openId, email: claims.email ?? (user ? user.email : null), name: userName ?? (user ? user.name : null), role: "super_admin", lastSignedIn: new Date() });
        user = await getUserByOpenId(openId);
        await createAuditLog({ actorId: openId, actorEmail: claims.email ?? user?.email ?? undefined, action: "owner.auto_promoted", entityType: "user", entityId: openId, afterJson: { role: "super_admin", autoPromoted: true } }).catch((e) => { captureServerError(e, { stage: "owner.auto_promoted.audit" }); });
      } else if (userName && !user.name) {
        await upsertUser({ openId, name: userName });
        user = await getUserByOpenId(openId);
      }
    } catch (error) {
      if (error instanceof TRPCError) throw error;
      throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
    }
  }

  if (!user) throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });

  let mfaSetupRequired = false;
  const mfaEnforced = ENV.mfaEnforce === "true" || (ENV.mfaEnforce !== "false" && !isTest()) || (isTest() && opts.ctx.req?.headers?.["x-test-enforce-mfa"] === "true");
  if (mfaEnforced) {
    const isManagerPlus = ["manager", "president", "developer", "super_admin"].includes(user.role);
    const mfaEnabled = Boolean((user as any)?.mfa?.enabled ?? (user as any)?.mfaEnabled);

    let mfaVerified = false;
    const cookieHeader = opts.ctx.req?.headers?.cookie;
    let sessionToken: string | null = cookieHeader ? parseCookieHeader(cookieHeader)[COOKIE_NAME] || null : null;
    if (!sessionToken && typeof opts.ctx.req?.headers?.authorization === "string" && opts.ctx.req.headers.authorization.startsWith("Bearer ")) {
      sessionToken = opts.ctx.req.headers.authorization.slice(7).trim();
    }
    if (sessionToken) {
      const session = await sdk.verifySession(sessionToken);
      if (session && session.mfaVerifiedAt && session.sub === user.openId) {
        // sessionVersion and isSessionValid revocation check
        const isLive = await validateSessionLiveness(session, user);
        const isFresh = Date.now() - session.mfaVerifiedAt <= MFA_VERIFIED_MAX_AGE_MS;
        if (isLive && isFresh) mfaVerified = true;
      }
    } else if (isTest() && (opts.ctx.user as any)?.mfaVerified === true) {
      const u = opts.ctx.user as any;
      if (!u.sub || u.sub === user.openId) mfaVerified = true;
    }

    const path = opts.path || "";
    const isMfaBypass = path.startsWith("securityMfa") || path === "auth.me" || path === "admin.me" || path === "auth.logout" || path === "system.health";
    if (isManagerPlus && !mfaEnabled) mfaSetupRequired = true;

    if (!isMfaBypass) {
      if (mfaEnabled && !mfaVerified) {
        throw new TRPCError({ code: "FORBIDDEN", message: "2단계 인증(MFA)이 필요합니다." });
      }
      if (isManagerPlus && !mfaEnabled) {
        const grace = ENV.mfaSetupGraceUntil;
        if (!grace || ymdKst() > grace) {
          throw new TRPCError({ code: "FORBIDDEN", message: "MFA_SETUP_REQUIRED: 2단계 인증(MFA) 등록이 필수입니다." });
        }
      }
    }
  }

  return opts.next({ ctx: { ...opts.ctx, user, mfaSetupRequired } });
});

export const firebaseAuthedProcedure = t.procedure.use(requireFirebaseUser);

export const agentProcedure = firebaseAuthedProcedure.use(
  t.middleware(async ({ ctx, next }) => {
    if (!["agent", "manager", "president", "developer", "super_admin"].includes(ctx.user?.role ?? "")) {
      throw new TRPCError({ code: "FORBIDDEN", message: "승인 대기 중입니다." });
    }
    return next();
  }),
);

export const managerProcedure = firebaseAuthedProcedure.use(
  t.middleware(async ({ ctx, next }) => {
    if (!["manager", "president", "developer", "super_admin"].includes(ctx.user?.role ?? "")) {
      throw new TRPCError({ code: "FORBIDDEN", message: `지점장/팀장 이상의 권한이 필요합니다. (${NOT_ADMIN_ERR_MSG})` });
    }
    return next();
  }),
);

export const firebaseAgentProcedure = agentProcedure;
export const firebaseAdminProcedure = managerProcedure;

export const presidentProcedure = firebaseAuthedProcedure.use(
  t.middleware(async ({ ctx, next }) => {
    if (!["president", "developer", "super_admin"].includes(ctx.user?.role ?? "")) {
      throw new TRPCError({ code: "FORBIDDEN", message: "사장님(대표) 이상의 권한이 필요합니다." });
    }
    return next();
  }),
);

export const developerProcedure = firebaseAuthedProcedure.use(
  t.middleware(async ({ ctx, next }) => {
    if (!["developer", "super_admin"].includes(ctx.user?.role ?? "")) {
      throw new TRPCError({ code: "FORBIDDEN", message: "개발자(시스템 총괄) 권한이 필요합니다." });
    }
    return next();
  }),
);

export const superAdminProcedure = firebaseAuthedProcedure.use(
  t.middleware(async ({ ctx, next }) => {
    if (ctx.user?.role !== "super_admin") throw new TRPCError({ code: "FORBIDDEN", message: "최고관리자 권한이 필요합니다." });
    return next();
  }),
);

export const branchScopedProcedure = firebaseAuthedProcedure.use(
  t.middleware(async ({ ctx, next }) => {
    const role = ctx.user?.role;
    const isGlobalAdmin = role === "president" || role === "developer" || role === "super_admin";
    return next({ ctx: { ...ctx, user: ctx.user, isGlobalAdmin, enforcedBranchId: isGlobalAdmin ? null : (ctx.user?.branchId || "gangnam") } });
  }),
);

export const adminProcedure = firebaseAdminProcedure;
