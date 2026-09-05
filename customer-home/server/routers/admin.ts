import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { firebaseAgentProcedure, firebaseAuthedProcedure, presidentProcedure, router } from "../_core/trpc.js";
import { ROLE_RANK, type UserRole } from "../_core/roles.js";
import { bumpSessionVersion, createAuditLog, getUserByOpenId, listAssignees, listUsers, updateUserRole, upsertUser, type PublicUser } from "../db.js";
import { listSessionsOfUser, revokeSessionDoc } from "../db/sessions.js";

async function handleSetUserRole(input: { openId: string; role: string }, ctx: any) {
  const callerRole = (ctx.user?.role ?? "pending") as UserRole;
  if (callerRole !== "manager" && callerRole !== "president" && callerRole !== "developer" && callerRole !== "super_admin") {
    throw new TRPCError({ code: "FORBIDDEN", message: "지점장/팀장 이상의 권한이 필요합니다." });
  }

  const existing = await getUserByOpenId(input.openId);
  if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "존재하지 않는 사용자입니다." });
  if (existing.role === "developer" || existing.role === "super_admin") {
    throw new TRPCError({ code: "FORBIDDEN", message: "개발자(시스템 총괄) 계정의 권한은 변경할 수 없습니다." });
  }
  if (ctx.user?.openId === input.openId) {
    throw new TRPCError({ code: "FORBIDDEN", message: "자기 자신의 권한은 변경할 수 없습니다." });
  }

  const targetCurrentRole = (existing.role ?? "pending") as UserRole;
  if ((ROLE_RANK[targetCurrentRole] ?? 0) > (ROLE_RANK[callerRole] ?? 0)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "자신보다 상위 등급 사용자의 권한은 변경할 수 없습니다." });
  }

  if (callerRole === "manager") {
    const callerBranch = ctx.user?.branchId ?? "gangnam";
    if (existing.branchId && existing.branchId !== callerBranch) {
      throw new TRPCError({ code: "FORBIDDEN", message: "타 지점 사용자의 권한은 변경할 수 없습니다." });
    }
    if (input.role !== "agent" && input.role !== "manager" && input.role !== "rejected") {
      throw new TRPCError({ code: "FORBIDDEN", message: "지점장은 상담원/팀장 권한만 부여할 수 있습니다." });
    }
  }

  if (callerRole === "president") {
    if (input.role !== "agent" && input.role !== "manager" && input.role !== "rejected") {
      throw new TRPCError({ code: "FORBIDDEN", message: "대표(사장)는 상담원, 팀장, 거절 권한만 지정할 수 있습니다." });
    }
  }

  if ((input.role === "president" || input.role === "developer" || input.role === "super_admin") && callerRole !== "super_admin" && callerRole !== "developer") {
    throw new TRPCError({ code: "FORBIDDEN", message: "사장/개발자 권한 지정은 개발자만 가능합니다." });
  }

  await updateUserRole(input.openId, input.role as any);
  await createAuditLog({
    actorId: ctx.user?.openId ?? "admin-system",
    actorEmail: ctx.user?.email ?? null,
    action: "user.role_change",
    entityType: "user",
    entityId: input.openId,
    beforeJson: { role: existing.role },
    afterJson: { role: input.role },
  });
  return { success: true };
}

export const adminRouter = router({
  me: firebaseAuthedProcedure.query(async ({ ctx }) => ({
    openId: ctx.user?.openId ?? "",
    email: ctx.user?.email ?? null,
    role: ctx.user?.role ?? "pending",
    name: ctx.user?.name ?? null,
    phone: ctx.user?.phone ?? null,
    ...(ctx.user?.branchId ? { branchId: ctx.user.branchId, branchName: "코웨이 Live Showroom" } : {}),
  })),
  registerProfile: firebaseAuthedProcedure
    .input(z.object({ name: z.string().min(2), phone: z.string().min(9), requestedRole: z.enum(["agent", "manager"]).optional() }))
    .mutation(async ({ input, ctx }) => {
      const openId = ctx.user?.openId;
      if (!openId) throw new TRPCError({ code: "UNAUTHORIZED", message: "인증 정보가 없습니다." });
      await upsertUser({ openId, name: input.name.trim(), phone: input.phone.trim(), requestedRole: input.requestedRole ?? "agent" });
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
  listUsers: firebaseAuthedProcedure.query(async ({ ctx }) => {
    const role = ctx.user?.role ?? "agent";
    if (role === "agent" || role === "pending" || role === "rejected") {
      throw new TRPCError({ code: "FORBIDDEN", message: "사장님(대표) 이상의 권한이 필요합니다." });
    }
    if (role === "manager" && !ctx.user?.branchId) {
      throw new TRPCError({ code: "FORBIDDEN", message: "사장님(대표) 이상의 권한이 필요합니다." });
    }
    const isMaster = role === "president" || role === "developer" || role === "super_admin";
    const all = await listUsers(role === "developer" || role === "super_admin");
    const toPublicUser = (u: any): PublicUser => {
      if (typeof (listUsers as any).toPublicUser === "function") return (listUsers as any).toPublicUser(u);
      return {
        id: u?.id || u?.openId || "", openId: u?.openId || u?.id || "",
        email: u?.email ?? null, name: u?.name ?? null, role: u?.role ?? "pending",
        phone: u?.phone ?? null, branchId: u?.branchId ?? null,
        createdAt: u?.createdAt ? new Date(u.createdAt) : new Date(),
        approvedAt: u?.approvedAt ? new Date(u.approvedAt) : null,
        mfaEnabled: Boolean(u?.mfaEnabled ?? u?.mfa?.enabled ?? (u?.mfa?.secretEnc != null)),
        workStatus: u?.workStatus ?? null, requestedRole: u?.requestedRole ?? null,
        lastSignedIn: u?.lastSignedIn ? new Date(u.lastSignedIn) : null,
      };
    };
    const sanitized: PublicUser[] = all.map(toPublicUser);
    if (isMaster) return sanitized;
    const callerBranch = ctx.user?.branchId;
    return sanitized.filter((u: PublicUser) => (!u.branchId || u.branchId === callerBranch) && (u.role === "agent" || u.role === "manager" || u.role === "pending"));
  }),
  updateUserName: firebaseAuthedProcedure
    .input(z.object({ openId: z.string().min(1), name: z.string().min(1).max(50) }))
    .mutation(async ({ input, ctx }) => {
      const role = ctx.user?.role;
      if (role !== "manager" && role !== "president" && role !== "developer" && role !== "super_admin") {
        throw new TRPCError({ code: "FORBIDDEN", message: "직원 이름 수정 권한이 없습니다 (팀장/대표/개발자 전용)." });
      }
      const existing = await getUserByOpenId(input.openId);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "존재하지 않는 사용자입니다." });
      await upsertUser({ openId: input.openId, name: input.name.trim() });
      await createAuditLog({
        actorId: ctx.user?.openId ?? "admin-system", actorEmail: ctx.user?.email ?? null,
        action: "user.name_change", entityType: "user", entityId: input.openId,
        beforeJson: { name: existing.name }, afterJson: { name: input.name.trim() },
      });
      return { success: true, name: input.name.trim() };
    }),
  setUserRole: firebaseAuthedProcedure
    .input(z.object({ openId: z.string().min(1), role: z.enum(["agent", "manager", "president", "developer", "rejected", "pending"]) }))
    .mutation(async ({ input, ctx }) => handleSetUserRole(input, ctx)),
  updateUserRole: firebaseAuthedProcedure
    .input(z.object({ openId: z.string().min(1), role: z.enum(["agent", "manager", "president", "developer", "rejected", "pending"]) }))
    .mutation(async ({ input, ctx }) => handleSetUserRole(input, ctx)),
  approveUser: firebaseAuthedProcedure
    .input(z.object({ openId: z.string().min(1), role: z.enum(["agent", "manager"]).default("agent") }))
    .mutation(async ({ input, ctx }) => handleSetUserRole({ openId: input.openId, role: input.role }, ctx)),
  forceLogout: presidentProcedure
    .input(z.object({ userId: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const existing = await getUserByOpenId(input.userId);
      const callerRole = (ctx.user?.role ?? "pending") as UserRole;
      const targetRole = (existing?.role ?? "pending") as UserRole;
      if ((ROLE_RANK[targetRole] ?? 0) > (ROLE_RANK[callerRole] ?? 0)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "자신보다 상위 등급 사용자는 강제 로그아웃할 수 없습니다." });
      }
      return { sessionVersion: await bumpSessionVersion(input.userId) };
    }),
  resendApproval: firebaseAuthedProcedure.mutation(async ({ ctx }) => {
    const user = ctx.user;
    if (!user) throw new TRPCError({ code: "UNAUTHORIZED" });
    const { firestore } = await import("../_core/firestore.js");
    const { createNotification } = await import("../db/notifications.js");
    const docRef = firestore.collection("users").doc(user.openId);
    const snap = await docRef.get();
    const lastRequest = snap.data()?.lastApprovalRequestAt;
    const now = Date.now();
    if (lastRequest) {
      const lastMs = lastRequest.toMillis ? lastRequest.toMillis() : new Date(lastRequest).getTime();
      if (now - lastMs < 10 * 60 * 1000) {
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "재승인 요청은 10분에 1회만 가능합니다." });
      }
    }
    const { Timestamp } = await import("firebase-admin/firestore");
    await docRef.update({ lastApprovalRequestAt: Timestamp.fromMillis(now) });
    await createNotification({
      type: "system",
      title: "승인 재요청",
      message: `${user.name || user.email}님이 계정 승인을 재요청했습니다.`,
      targetRoles: ["president", "developer", "super_admin"],
      branchId: user.branchId ?? null,
    });
    return { success: true };
  }),
  setOnboardingDone: firebaseAuthedProcedure.mutation(async ({ ctx }) => {
    const user = ctx.user;
    if (!user) throw new TRPCError({ code: "UNAUTHORIZED" });
    const { firestore } = await import("../_core/firestore.js");
    await firestore.collection("users").doc(user.openId).update({ onboardingDone: true });
    return { success: true };
  }),
});
