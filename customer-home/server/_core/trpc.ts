import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context.js";
import { getBearerToken, verifyFirebaseIdToken } from "../firebaseToken.js";
import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from "../../shared/const.js";
import { getUserByOpenId, upsertUser } from "../db.js";
import type { User } from "../db/admin.js";
import { ENV } from "./env.js";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
});

export const router = t.router;
export const publicProcedure = t.procedure;

// 로컬 개발/테스트용 프리패스 마스터 유저
export const DEV_MASTER_USER: User = {
  id: "dev-master-1",
  openId: "dev-president",
  email: "president@coway.local",
  name: "대표이사(로컬)",
  phone: "010-0000-0000",
  role: "president",
  branchId: "gangnam",
  workStatus: "ready",
  requestedRole: null,
  loginMethod: "local",
  createdAt: new Date(),
  updatedAt: new Date(),
  lastSignedIn: new Date(),
};

const requireUser = t.middleware(async opts => {
  const { ctx, next } = opts;
  const user = ctx.user ?? DEV_MASTER_USER;
  return next({ ctx: { ...ctx, user } });
});

export const protectedProcedure = t.procedure.use(requireUser);

const requireFirebaseUser = t.middleware(async opts => {
  const token = getBearerToken(opts.ctx.req);
  if (!token) {
    const user = opts.ctx.user ?? DEV_MASTER_USER;
    return opts.next({ ctx: { ...opts.ctx, user } });
  }

  try {
    const claims = await verifyFirebaseIdToken(token);
    const openId = (claims.user_id || claims.sub) as string | undefined;
    if (!openId) {
      const user = opts.ctx.user ?? DEV_MASTER_USER;
      return opts.next({ ctx: { ...opts.ctx, user } });
    }

    let user = await getUserByOpenId(openId);
    const userName = (claims.name as string | undefined) ?? null;
    const email = (claims.email as string | undefined)?.toLowerCase() ?? "";
    const isOwner = (ENV.ownerOpenId && openId === ENV.ownerOpenId) || email === "eorldjq1019@gmail.com";

    if (!user) {
      await upsertUser({
        openId,
        email: claims.email ?? null,
        name: userName,
        role: isOwner ? "super_admin" : "agent",
        lastSignedIn: new Date(),
      });
      user = await getUserByOpenId(openId);
    }

    return opts.next({
      ctx: {
        ...opts.ctx,
        user: user ?? DEV_MASTER_USER,
      },
    });
  } catch (error) {
    const user = opts.ctx.user ?? DEV_MASTER_USER;
    return opts.next({ ctx: { ...opts.ctx, user } });
  }
});

export const firebaseAuthedProcedure = t.procedure.use(requireFirebaseUser);

export const agentProcedure = firebaseAuthedProcedure.use(
  t.middleware(async opts => {
    const role = opts.ctx.user?.role;
    const allowed = role === "agent" || role === "manager" || role === "president" || role === "developer" || role === "super_admin";
    if (role && !allowed) {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }
    return opts.next();
  }),
);

export const firebaseAgentProcedure = agentProcedure;
export const firebaseAdminProcedure = agentProcedure;

export const managerProcedure = firebaseAuthedProcedure.use(
  t.middleware(async opts => {
    const role = opts.ctx.user?.role;
    const allowed = role === "manager" || role === "president" || role === "developer" || role === "super_admin";
    if (role && !allowed) {
      throw new TRPCError({ code: "FORBIDDEN", message: "지점장/팀장 이상의 권한이 필요합니다." });
    }
    return opts.next();
  }),
);

export const presidentProcedure = firebaseAuthedProcedure.use(
  t.middleware(async opts => {
    const role = opts.ctx.user?.role;
    const allowed = role === "president" || role === "developer" || role === "super_admin";
    if (role && !allowed) {
      throw new TRPCError({ code: "FORBIDDEN", message: "사장님(대표) 이상의 권한이 필요합니다." });
    }
    return opts.next();
  }),
);

export const developerProcedure = firebaseAuthedProcedure.use(
  t.middleware(async opts => {
    const role = opts.ctx.user?.role;
    const allowed = role === "developer" || role === "super_admin";
    if (role && !allowed) {
      throw new TRPCError({ code: "FORBIDDEN", message: "개발자(시스템 총괄) 권한이 필요합니다." });
    }
    return opts.next();
  }),
);

export const superAdminProcedure = presidentProcedure;

export const branchScopedProcedure = firebaseAuthedProcedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;
    const role = ctx.user?.role;
    const isGlobalAdmin = role === "president" || role === "developer" || role === "super_admin";
    const userBranch = ctx.user?.branchId || "gangnam";

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
        isGlobalAdmin,
        enforcedBranchId: isGlobalAdmin ? null : userBranch,
      },
    });
  }),
);

export const adminProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;
    const role = ctx.user?.role;
    const allowed = role === "agent" || role === "manager" || role === "president" || role === "developer" || role === "super_admin" || (role as any) === "admin";
    if (ctx.user && !allowed) {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }
    return next({
      ctx: {
        ...ctx,
        user: ctx.user ?? DEV_MASTER_USER,
      },
    });
  }),
);
