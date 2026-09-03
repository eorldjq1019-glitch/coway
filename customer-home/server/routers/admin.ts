import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { firebaseAgentProcedure, firebaseAuthedProcedure, presidentProcedure, router } from "../_core/trpc.js";
import { ROLE_RANK, type UserRole } from "../_core/roles.js";
import {
  bumpSessionVersion,
  createAuditLog,
  getUserByOpenId,
  listAssignees,
  listUsers,
  updateUserRole,
  upsertUser,
} from "../db.js";
import { listSessionsOfUser, revokeSessionDoc } from "../db/sessions.js";

export const adminRouter = router({
  me: firebaseAuthedProcedure.query(async ({ ctx }) => {
    return {
      openId: ctx.user?.openId ?? "",
      email: ctx.user?.email ?? null,
      role: ctx.user?.role ?? "pending",
      name: ctx.user?.name ?? null,
      phone: ctx.user?.phone ?? null,
      ...(ctx.user?.branchId ? { branchId: ctx.user.branchId, branchName: "코웨이 Live Showroom" } : {}),
    };
  }),
  registerProfile: firebaseAuthedProcedure
    .input(
      z.object({
        name: z.string().min(2),
        phone: z.string().min(9),
        requestedRole: z.enum(["agent", "manager"]).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const openId = ctx.user?.openId;
      if (!openId) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "인증 정보가 없습니다." });
      }
      await upsertUser({
        openId,
        name: input.name.trim(),
        phone: input.phone.trim(),
        requestedRole: input.requestedRole ?? "agent",
      });
      return { success: true };
    }),
  listAssignees: firebaseAgentProcedure.query(async ({ ctx }) => {
    const list = await listAssignees();
    const isMaster = ctx.user?.role === "president" || ctx.user?.role === "developer" || ctx.user?.role === "super_admin";
    if (isMaster) return list;
    const branch = ctx.user?.branchId ?? "gangnam";
    return list.filter((a: any) => !a.branchId || a.branchId === branch);
  }),
  mySessions: firebaseAgentProcedure.query(async ({ ctx }) => {
    const uid = ctx.user?.openId;
    if (!uid) return [];
    return listSessionsOfUser(uid);
  }),
  revokeSession: firebaseAgentProcedure
    .input(z.object({ sid: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const uid = ctx.user?.openId;
      if (!uid) throw new TRPCError({ code: "UNAUTHORIZED", message: "인증 정보가 없습니다." });
      await revokeSessionDoc(uid, input.sid);
      return { success: true };
    }),
  listUsers: presidentProcedure.query(async ({ ctx }) => {
    const isDev = ctx.user?.role === "developer" || ctx.user?.role === "super_admin";
    return listUsers(isDev);
  }),
  updateUserName: firebaseAuthedProcedure
    .input(
      z.object({
        openId: z.string().min(1),
        name: z.string().min(1).max(50),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const role = ctx.user?.role;
      const allowed = role === "manager" || role === "president" || role === "developer" || role === "super_admin";
      if (!allowed) {
        throw new TRPCError({ code: "FORBIDDEN", message: "직원 이름 수정 권한이 없습니다 (팀장/대표/개발자 전용)." });
      }
      const existing = await getUserByOpenId(input.openId);
      if (!existing) {
        throw new TRPCError({ code: "NOT_FOUND", message: "존재하지 않는 사용자입니다." });
      }
      await upsertUser({
        openId: input.openId,
        name: input.name.trim(),
      });
      await createAuditLog({
        actorId: ctx.user?.openId ?? "admin-system",
        actorEmail: ctx.user?.email ?? null,
        action: "user.name_change",
        entityType: "user",
        entityId: input.openId,
        beforeJson: { name: existing.name },
        afterJson: { name: input.name.trim() },
      });
      return { success: true, name: input.name.trim() };
    }),
  setUserRole: presidentProcedure
    .input(
      z.object({
        openId: z.string().min(1),
        role: z.enum(["agent", "manager", "president", "developer", "rejected", "pending"]),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const existing = await getUserByOpenId(input.openId);
      if (!existing) {
        throw new TRPCError({ code: "NOT_FOUND", message: "존재하지 않는 사용자입니다." });
      }
      if (existing.role === "developer" || existing.role === "super_admin") {
        throw new TRPCError({ code: "FORBIDDEN", message: "개발자(시스템 총괄) 계정의 권한은 변경할 수 없습니다." });
      }
      if (ctx.user?.openId === input.openId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "자기 자신의 권한은 변경할 수 없습니다." });
      }

      const callerRole = (ctx.user?.role ?? "pending") as UserRole;
      const targetCurrentRole = (existing.role ?? "pending") as UserRole;
      if ((ROLE_RANK[targetCurrentRole] ?? 0) > (ROLE_RANK[callerRole] ?? 0)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "자신보다 상위 등급 사용자의 권한은 변경할 수 없습니다." });
      }

      if (callerRole === "president") {
        const allowedForPresident = input.role === "agent" || input.role === "manager" || input.role === "rejected";
        if (!allowedForPresident) {
          throw new TRPCError({ code: "FORBIDDEN", message: "대표(사장)는 상담원, 팀장, 거절 권한만 지정할 수 있습니다." });
        }
      }

      if ((input.role === "president" || input.role === "developer") && callerRole !== "super_admin") {
        throw new TRPCError({ code: "FORBIDDEN", message: "사장/개발자 권한 지정은 최고관리자만 가능합니다." });
      }

      await updateUserRole(input.openId, input.role);
      const actorId = ctx.user?.openId ?? "admin-system";
      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: "user.role_change",
        entityType: "user",
        entityId: input.openId,
        beforeJson: { role: existing.role },
        afterJson: { role: input.role },
      });
      return { success: true };
    }),
  forceLogout: presidentProcedure
    .input(
      z.object({
        userId: z.string().min(1),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const existing = await getUserByOpenId(input.userId);
      const callerRole = (ctx.user?.role ?? "pending") as UserRole;
      const targetRole = (existing?.role ?? "pending") as UserRole;
      if ((ROLE_RANK[targetRole] ?? 0) > (ROLE_RANK[callerRole] ?? 0)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "자신보다 상위 등급 사용자는 강제 로그아웃할 수 없습니다." });
      }
      const sessionVersion = await bumpSessionVersion(input.userId);
      return { sessionVersion };
    }),
});
