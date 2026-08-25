import { z } from "zod";
import { firebaseAuthedProcedure, router, superAdminProcedure } from "../_core/trpc.js";
import { createAuditLog, getUserByOpenId, listUsers, updateUserRole, upsertUser } from "../db.js";

export const adminRouter = router({
  me: firebaseAuthedProcedure.query(async ({ ctx }) => {
    return {
      openId: ctx.user?.openId ?? "",
      email: ctx.user?.email ?? null,
      role: ctx.user?.role ?? "pending",
      name: ctx.user?.name ?? null,
      phone: ctx.user?.phone ?? null,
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
        throw new Error("인증 정보가 없습니다.");
      }
      await upsertUser({
        openId,
        name: input.name.trim(),
        phone: input.phone.trim(),
        requestedRole: input.requestedRole ?? "agent",
      });
      return { success: true };
    }),
  listUsers: superAdminProcedure.query(async ({ ctx }) => {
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
        throw new Error("직원 이름 수정 권한이 없습니다 (팀장/대표/개발자 전용).");
      }
      const existing = await getUserByOpenId(input.openId);
      if (!existing) {
        throw new Error("존재하지 않는 사용자입니다.");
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
  setUserRole: superAdminProcedure
    .input(
      z.object({
        openId: z.string().min(1),
        role: z.enum(["agent", "manager", "president", "rejected", "pending"]),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const existing = await getUserByOpenId(input.openId);
      if (!existing) {
        throw new Error("존재하지 않는 사용자입니다.");
      }
      if (existing.role === "developer" || existing.role === "super_admin") {
        throw new Error("개발자(시스템 총괄) 계정의 권한은 변경할 수 없습니다.");
      }
      const isDev = ctx.user?.role === "developer" || ctx.user?.role === "super_admin";
      if (input.role === "president" && !isDev) {
        throw new Error("사장(대표) 권한 지정은 개발자(시스템 총괄)만 가능합니다.");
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
});
