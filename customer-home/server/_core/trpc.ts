import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context.js";
import { formatTrpcError } from "./errorFormat.js";
import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG, COOKIE_NAME } from "../../shared/const.js";
import type { User } from "../db.js";
import { ENV, isTest } from "./env.js";
import { ymdKst } from "../../shared/kst.js";
import { parse as parseCookieHeader } from "cookie";
import { sdk, validateSessionLiveness, isMfaFresh } from "./sdk.js";
import { resolveFirebaseUser } from "./firebaseAuth.js";
import { memoUserForRequest } from "./requestUserMemo.js";
import { normalizeRole as sanitizeRole } from "./roles.js";
import { isMfaRequiredRole } from "../../shared/roles.js";
import { resolveBranchScope } from "../../shared/branchScope.js";
import { listOrganizationUnits } from "../db/business.org.js";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
  errorFormatter: ({ shape, error }) => formatTrpcError(shape, error),
});

export const router = t.router;
export const publicProcedure = t.procedure;

const requireUser = t.middleware(async ({ ctx, next }) => {
  if (!ctx.user) throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  if (ctx.user.role === "resigned" || ctx.user.role === "revoked") {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }
  if (ctx.user.role) (ctx.user as any).role = sanitizeRole(ctx.user.role);
  return next({ ctx: { ...ctx, user: ctx.user } });
});

export const protectedProcedure = t.procedure.use(requireUser);

const requireFirebaseUser = t.middleware(async opts => {
  if (isTest() && opts.ctx.user && opts.ctx.req?.headers?.["x-test-enforce-mfa"] !== "true") {
    if (opts.ctx.user.role === "resigned" || opts.ctx.user.role === "revoked") {
      throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
    }
    if (opts.ctx.user.role) (opts.ctx.user as any).role = sanitizeRole(opts.ctx.user.role);
    const mfaVerified = Boolean((opts.ctx.user as any)?.mfaVerified);
    return opts.next({ ctx: { ...opts.ctx, user: opts.ctx.user, mfaVerified } });
  }
  let user: User | null | undefined = (isTest() && opts.ctx.user) ? opts.ctx.user : null;
  if (!user) {
    user = await memoUserForRequest(opts.ctx.req, () => resolveFirebaseUser(opts.ctx.req));
  }
  if (!user) throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  if (user.role === "resigned" || user.role === "revoked") {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }
  if (user.role) (user as any).role = sanitizeRole(user.role);

  let mfaSetupRequired = false;
  const mfaEnforced = ENV.mfaEnforce === "true" || (ENV.mfaEnforce !== "false" && !isTest()) || (isTest() && opts.ctx.req?.headers?.["x-test-enforce-mfa"] === "true");
  let mfaVerified = false;
  if (mfaEnforced) {
    const mfaRoleRequired = isMfaRequiredRole(user.role);
    const mfaEnabled = Boolean((user as any)?.mfa?.enabled ?? (user as any)?.mfaEnabled);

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
        const isFresh = isMfaFresh(session);
        if (isLive && isFresh) mfaVerified = true;
      }
    } else if (isTest() && (opts.ctx.user as any)?.mfaVerified === true) {
      const u = opts.ctx.user as any;
      if (!u.sub || u.sub === user.openId) mfaVerified = true;
    }

    const path = opts.path || "";
    const isMfaBypass = (path.startsWith("securityMfa") && path !== "securityMfa.disable") || path === "auth.me" || path === "admin.me" || path === "auth.logout" || path === "system.health";
    if (mfaRoleRequired && !mfaEnabled) mfaSetupRequired = true;

    if (!isMfaBypass) {
      if (mfaEnabled && !mfaVerified) {
        throw new TRPCError({ code: "FORBIDDEN", message: "2단계 인증(MFA)이 필요합니다." });
      }
      if (mfaRoleRequired && !mfaEnabled && path !== "securityMfa.disable") {
        const grace = ENV.mfaSetupGraceUntil;
        if (!grace || ymdKst() > grace) {
          throw new TRPCError({ code: "FORBIDDEN", message: "MFA_SETUP_REQUIRED: 2단계 인증(MFA) 등록이 필수입니다." });
        }
      }
    }
  }

  return opts.next({ ctx: { ...opts.ctx, user, mfaSetupRequired, mfaVerified } });
});

export const firebaseAuthedProcedure = t.procedure.use(requireFirebaseUser);

export const agentProcedure = firebaseAuthedProcedure.use(
  t.middleware(async ({ ctx, next }) => {
    if (!["agent", "manager", "branch_manager", "president", "super_admin"].includes(ctx.user?.role ?? "")) {
      throw new TRPCError({ code: "FORBIDDEN", message: "승인 대기 중입니다." });
    }
    return next();
  }),
);

export const managerProcedure = firebaseAuthedProcedure.use(
  t.middleware(async ({ ctx, next }) => {
    if (!["manager", "branch_manager", "president", "super_admin"].includes(ctx.user?.role ?? "")) {
      throw new TRPCError({ code: "FORBIDDEN", message: `팀장 이상의 권한이 필요합니다. (${NOT_ADMIN_ERR_MSG})` });
    }
    return next();
  }),
);

export const branchManagerProcedure = firebaseAuthedProcedure.use(
  t.middleware(async ({ ctx, next }) => {
    if (!["branch_manager", "president", "super_admin"].includes(ctx.user?.role ?? "")) {
      throw new TRPCError({ code: "FORBIDDEN", message: "지점장 이상의 권한이 필요합니다." });
    }
    return next();
  }),
);

export const firebaseAgentProcedure = agentProcedure;
export const firebaseAdminProcedure = managerProcedure;

export const hqEditorProcedure = firebaseAuthedProcedure.use(
  t.middleware(async ({ ctx, next }) => {
    const role = ctx.user?.role;
    const isAllowed = role === "president" || role === "super_admin" || (ctx.user as any)?.homeEditor === true;
    if (!isAllowed) {
      throw new TRPCError({ code: "FORBIDDEN", message: "본사 담당자만 홈을 편집할 수 있습니다." });
    }
    return next();
  }),
);

export const presidentProcedure = firebaseAuthedProcedure.use(
  t.middleware(async ({ ctx, next }) => {
    if (!["president", "super_admin"].includes(ctx.user?.role ?? "")) {
      throw new TRPCError({ code: "FORBIDDEN", message: "사장님(대표) 이상의 권한이 필요합니다." });
    }
    return next();
  }),
);

export const developerProcedure = firebaseAuthedProcedure.use(
  t.middleware(async ({ ctx, next }) => {
    if (ctx.user?.role !== "super_admin") {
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

export const branchScopedProcedure = agentProcedure.use(
  t.middleware(async ({ ctx, next }) => {
    const role = ctx.user?.role;
    const isGlobalAdmin = role === "president" || role === "super_admin";
    const branches = role === "branch_manager" ? await listOrganizationUnits() : [];
    const branchScope = resolveBranchScope(ctx.user, branches);
    const enforcedBranchId = isGlobalAdmin ? null : (ctx.user?.branchId ?? null);
    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
        isGlobalAdmin,
        branchScope,
        enforcedBranchId,
      },
    });
  }),
);

export const adminProcedure = firebaseAdminProcedure;
