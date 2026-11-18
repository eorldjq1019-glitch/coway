import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { firebaseAgentProcedure, firebaseAuthedProcedure, presidentProcedure, router } from "../_core/trpc.js";
import { ROLE_RANK, normalizeRole } from "../_core/roles.js";
import { bumpSessionVersion, createAuditLog, getUserByOpenId, listAssignees, listUsers, updateUserRole, upsertUser, countUserActivity, purgeUser, mergeDuplicateUsers, type PublicUser } from "../db.js";
import { listSessionsOfUser, revokeSessionDoc } from "../db/sessions.js";
import { purgeLeadImmediately } from "../db/retention.js";
import { decidePurgeMode } from "../../shared/userPurge.js";
import { unitDisplayName } from "../../shared/branchTypes.js";
import { getOrganizationUnitFresh, listOrganizationUnits } from "../db/business.org.js";
import { assertMergeAllowed } from "../_core/adminMergeGuard.js";
import { captureServerError } from "../_core/monitoring.js";
import { handleSameAccountDedupe } from "../db/admin.userDocs.js";
import { menuGrantsForRole } from "../db/roleMenuPerms.js";

export async function getAuthClient() {
  return (await import("firebase-admin/auth")).getAuth();
}

async function disableAuthUser(uid: string, actorId: string, actorEmail: string | null) {
  try { await (await getAuthClient()).updateUser(uid, { disabled: true }); }
  catch (err: any) { await createAuditLog({ actorId, actorEmail, action: "user.auth_disable_failed", entityType: "user", entityId: uid, afterJson: { error: err?.message || String(err) } }); }
}

async function handleSetUserRole(input: { openId: string; role: string }, ctx: any) {
  const callerRole = normalizeRole(ctx.user?.role);
  if (callerRole !== "president" && callerRole !== "super_admin") throw new TRPCError({ code: "FORBIDDEN", message: "사장님(대표) 이상의 권한이 필요합니다." });
  const existing = await getUserByOpenId(input.openId);
  if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "존재하지 않는 사용자입니다." });
  if (normalizeRole(existing.role) === "super_admin") throw new TRPCError({ code: "FORBIDDEN", message: "개발자(시스템 총괄) 계정의 권한은 변경할 수 없습니다." });
  if ((existing as any).isPurged) throw new TRPCError({ code: "FORBIDDEN", message: "개인정보가 파기된 계정은 복구할 수 없습니다." });
  if (ctx.user?.openId === input.openId) throw new TRPCError({ code: "FORBIDDEN", message: "자기 자신의 권한은 변경할 수 없습니다." });
  const callerRank = ROLE_RANK[callerRole] ?? 0, targetCurrentRank = ROLE_RANK[normalizeRole(existing.role)] ?? 0;
  if (targetCurrentRank >= callerRank) throw new TRPCError({ code: "FORBIDDEN", message: "자신과 동급이거나 상위 등급 사용자의 권한은 변경할 수 없습니다." });
  if (callerRole === "president" && !["agent", "manager", "branch_manager", "rejected", "revoked", "resigned"].includes(input.role)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "대표(사장)는 상담원, 팀장, 지점장, 거절 권한만 지정할 수 있습니다." });
  }
  if ((ROLE_RANK[normalizeRole(input.role)] ?? 0) >= callerRank) throw new TRPCError({ code: "FORBIDDEN", message: "자신과 동급 이상의 권한은 부여할 수 없습니다." });
  const callerBranch = ctx.user?.branchId;
  if (callerRole !== "super_admin" && callerBranch && existing.branchId && existing.branchId !== callerBranch) {
    throw new TRPCError({ code: "FORBIDDEN", message: "타 지점 사용자의 권한은 변경할 수 없습니다." });
  }
  await updateUserRole(input.openId, input.role as any);
  if (input.role === "resigned" || input.role === "revoked") await bumpSessionVersion(input.openId);
  if (!existing.branchId && callerBranch) await upsertUser({ openId: input.openId, branchId: callerBranch });
  await createAuditLog({
    actorId: ctx.user?.openId ?? "admin-system", actorEmail: ctx.user?.email ?? null,
    action: "user.role_change", entityType: "user", entityId: input.openId,
    beforeJson: { role: existing.role }, afterJson: { role: input.role },
  });
  return { success: true };
}

export const adminRouter = router({
  me: firebaseAuthedProcedure.query(async ({ ctx }) => ({
    openId: ctx.user?.openId ?? "", email: ctx.user?.email ?? null,
    role: ctx.user?.role ?? "pending", name: ctx.user?.name ?? null, phone: ctx.user?.phone ?? null,
    menuGrants: await menuGrantsForRole(ctx.user?.role ?? "pending"),
    ...(ctx.user?.branchId ? {
      branchId: ctx.user.branchId,
      branchName: await listOrganizationUnits().then((units) => { const u = units.find((x) => x.id === ctx.user!.branchId); return u ? unitDisplayName(u) : null; }).catch((err) => { captureServerError(err, { stage: "admin.me.branchName" }); return null; }),
    } : {}),
  })),
  registerProfile: firebaseAuthedProcedure.input(z.object({ name: z.string().min(2), phone: z.string().min(9), requestedRole: z.enum(["agent", "manager"]).optional() })).mutation(async ({ input, ctx }) => {
    if (!ctx.user?.openId) throw new TRPCError({ code: "UNAUTHORIZED", message: "인증 정보가 없습니다." });
    await upsertUser({ openId: ctx.user.openId, name: input.name.trim(), phone: input.phone.trim(), requestedRole: input.requestedRole ?? "agent" });
    return { success: true };
  }),
  listAssignees: firebaseAgentProcedure.query(async ({ ctx }) => {
    const list = await listAssignees();
    if (ctx.user?.role === "president" || ctx.user?.role === "super_admin") return list;
    const branch = ctx.user?.branchId;
    return branch ? list.filter((a: any) => !a.branchId || a.branchId === branch) : list.filter((a: any) => !a.branchId);
  }),
  mySessions: firebaseAgentProcedure.query(async ({ ctx }) => (ctx.user?.openId ? listSessionsOfUser(ctx.user.openId) : [])),
  revokeSession: firebaseAgentProcedure.input(z.object({ sid: z.string().min(1) })).mutation(async ({ input, ctx }) => {
    if (!ctx.user?.openId) throw new TRPCError({ code: "UNAUTHORIZED", message: "인증 정보가 없습니다." });
    await revokeSessionDoc(ctx.user.openId, input.sid);
    return { success: true };
  }),
  listUsers: firebaseAuthedProcedure.query(async ({ ctx }) => {
    const role = ctx.user?.role ?? "agent";
    if (role === "agent" || role === "pending" || role === "rejected" || role === "resigned" || role === "revoked" || (role === "manager" && !ctx.user?.branchId)) {
      throw new TRPCError({ code: "FORBIDDEN", message: "사장님(대표) 이상의 권한이 필요합니다." });
    }
    const isMaster = role === "president" || role === "super_admin", all = await listUsers(role === "super_admin", true);
    const visible = all.filter((u: any) => !u.systemAccount);
    const sanitized: PublicUser[] = visible.map((u: any) => (listUsers as any).toPublicUser?.(u) ?? u);
    if (isMaster) return sanitized;
    const callerBranch = ctx.user?.branchId;
    return sanitized.filter((u: PublicUser) => (u.branchId === callerBranch) && (u.role === "agent" || u.role === "manager" || u.role === "pending"));
  }),
  updateUserName: firebaseAuthedProcedure.input(z.object({ openId: z.string().min(1), name: z.string().min(1).max(50) })).mutation(async ({ input, ctx }) => {
    const role = ctx.user?.role;
    if (role !== "manager" && role !== "president" && role !== "super_admin") throw new TRPCError({ code: "FORBIDDEN", message: "직원 이름 수정 권한이 없습니다." });
    const existing = await getUserByOpenId(input.openId);
    if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "존재하지 않는 사용자입니다." });
    if (ctx.user?.openId !== input.openId) {
      const callerRole = normalizeRole(role), callerRank = ROLE_RANK[callerRole] ?? 0, targetRank = ROLE_RANK[normalizeRole(existing.role)] ?? 0;
      if (targetRank >= callerRank) throw new TRPCError({ code: "FORBIDDEN", message: "자신과 동급이거나 상위 등급 사용자의 이름은 변경할 수 없습니다." });
      if (callerRank < (ROLE_RANK.president ?? 4) && (!ctx.user?.branchId || existing.branchId !== ctx.user.branchId)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "타 지점 사용자의 이름은 변경할 수 없습니다." });
      }
    }
    await upsertUser({ openId: input.openId, name: input.name.trim() });
    await createAuditLog({ actorId: ctx.user?.openId ?? "admin-system", actorEmail: ctx.user?.email ?? null, action: "user.name_change", entityType: "user", entityId: input.openId, beforeJson: { name: existing.name }, afterJson: { name: input.name.trim() } });
    return { success: true, name: input.name.trim() };
  }),
  setUserRole: presidentProcedure.input(z.object({ openId: z.string().min(1), role: z.enum(["agent", "manager", "branch_manager", "president", "rejected", "pending", "revoked", "resigned"]) })).mutation(async ({ input, ctx }) => handleSetUserRole(input, ctx)),
  updateUserRole: presidentProcedure.input(z.object({ openId: z.string().min(1), role: z.enum(["agent", "manager", "branch_manager", "president", "rejected", "pending", "revoked", "resigned"]) })).mutation(async ({ input, ctx }) => handleSetUserRole(input, ctx)),
  approveUser: presidentProcedure.input(z.object({ openId: z.string().min(1), role: z.enum(["agent", "manager"]).default("agent") })).mutation(async ({ input, ctx }) => handleSetUserRole({ openId: input.openId, role: input.role }, ctx)),
  setAssignPause: presidentProcedure
    .input(z.object({
      userId: z.string().min(1),
      from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "날짜 형식(YYYY-MM-DD)이 올바르지 않습니다.").nullable().optional(),
      until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "날짜 형식(YYYY-MM-DD)이 올바르지 않습니다.").nullable(),
    }))
    .mutation(async ({ input, ctx }) => {
      const target = await getUserByOpenId(input.userId);
      if (!target) throw new TRPCError({ code: "NOT_FOUND", message: "존재하지 않는 사용자입니다." });
      let finalFrom: string | null = null, finalUntil: string | null = null;
      if (input.until !== null) {
        const { cleanDate, leaveDays } = await import("../../shared/leavePeriod.js"), { ymdKst } = await import("../../shared/kst.js");
        const until = cleanDate(input.until), today = ymdKst(new Date());
        if (!until) throw new TRPCError({ code: "BAD_REQUEST", message: "유효하지 않은 날짜입니다." });
        if (until < today) throw new TRPCError({ code: "BAD_REQUEST", message: "과거 날짜는 지정할 수 없습니다." });
        const from = cleanDate(input.from ?? today);
        if (!from) throw new TRPCError({ code: "BAD_REQUEST", message: "유효하지 않은 날짜입니다." });
        if (from > until) throw new TRPCError({ code: "BAD_REQUEST", message: "시작일은 종료일보다 앞서야 합니다." });
        const days = leaveDays(from, until);
        if (days === null || days > 366) throw new TRPCError({ code: "BAD_REQUEST", message: "휴가 기간은 최대 366일까지 설정할 수 있습니다." });
        finalFrom = from; finalUntil = until;
      }
      await upsertUser({ openId: target.openId, assignPauseFrom: finalFrom, assignPausedUntil: finalUntil });
      await createAuditLog({
        actorId: ctx.user?.openId ?? "admin-system", actorEmail: ctx.user?.email ?? null, action: "user.set_assign_pause", entityType: "user", entityId: target.openId,
        beforeJson: { assignPauseFrom: (target as any).assignPauseFrom ?? null, assignPausedUntil: (target as any).assignPausedUntil ?? null },
        afterJson: { assignPauseFrom: finalFrom, assignPausedUntil: finalUntil },
      });
      return { success: true, assignPauseFrom: finalFrom, assignPausedUntil: finalUntil };
    }),
  setUserBranch: presidentProcedure.input(z.object({ openId: z.string().min(1), branchId: z.string().min(1).nullable() })).mutation(async ({ input, ctx }) => {
    const target = await getUserByOpenId(input.openId);
    if (!target) throw new TRPCError({ code: "NOT_FOUND", message: "존재하지 않는 사용자입니다." });
    const callerRole = normalizeRole(ctx.user?.role), callerRank = ROLE_RANK[callerRole] ?? 0, targetRank = ROLE_RANK[normalizeRole(target.role)] ?? 0;
    if (targetRank >= callerRank) throw new TRPCError({ code: "FORBIDDEN", message: "자신과 동급이거나 상위 등급 사용자의 지점은 변경할 수 없습니다." });
    if (input.branchId !== null && !(await getOrganizationUnitFresh(input.branchId))) throw new TRPCError({ code: "BAD_REQUEST", message: "존재하지 않는 지점입니다." });
    await upsertUser({ openId: input.openId, branchId: input.branchId });
    await createAuditLog({ actorId: ctx.user?.openId ?? "admin-system", actorEmail: ctx.user?.email ?? null, action: "user.set_branch", entityType: "user", entityId: input.openId, beforeJson: { branchId: target.branchId ?? null }, afterJson: { branchId: input.branchId } });
    return { success: true };
  }),
  forceLogout: presidentProcedure.input(z.object({ userId: z.string().min(1) })).mutation(async ({ input, ctx }) => {
    const existing = await getUserByOpenId(input.userId);
    if ((ROLE_RANK[normalizeRole(existing?.role)] ?? 0) > (ROLE_RANK[normalizeRole(ctx.user?.role)] ?? 0)) throw new TRPCError({ code: "FORBIDDEN", message: "자신보다 상위 등급 사용자는 강제 로그아웃할 수 없습니다." });
    const sessionVersion = await bumpSessionVersion(input.userId);
    void createAuditLog({ actorId: ctx.user?.openId ?? "admin-system", actorEmail: ctx.user?.email ?? null, action: "user.force_logout", entityType: "user", entityId: input.userId, afterJson: { sessionVersion } }).catch((err) => captureServerError(err, { stage: "admin.forceLogout.audit" }));
    return { sessionVersion };
  }),
  previewPurgeUser: presidentProcedure.input(z.object({ openId: z.string().min(1) })).query(async ({ input, ctx }) => {
    const target = await getUserByOpenId(input.openId);
    if (!target) throw new TRPCError({ code: "NOT_FOUND", message: "존재하지 않는 사용자입니다." });
    const activityCount = await countUserActivity(input.openId);
    const decision = decidePurgeMode({ targetRole: normalizeRole(target.role), actorRole: normalizeRole(ctx.user.role), isSelf: ctx.user.openId === input.openId, hasActivity: activityCount > 0 });
    return { mode: decision.mode, reason: decision.reason, activityCount };
  }),
  purgeUser: presidentProcedure.input(z.object({ openId: z.string().min(1) })).mutation(async ({ input, ctx }) => {
    const target = await getUserByOpenId(input.openId);
    if (!target) throw new TRPCError({ code: "NOT_FOUND", message: "존재하지 않는 사용자입니다." });
    const count = await countUserActivity(input.openId);
    const decision = decidePurgeMode({ targetRole: normalizeRole(target.role), actorRole: normalizeRole(ctx.user.role), isSelf: ctx.user.openId === input.openId, hasActivity: count > 0 });
    if (decision.mode === "blocked") throw new TRPCError({ code: "FORBIDDEN", message: decision.reason });
    await purgeUser(input.openId, decision.mode);
    if (decision.mode === "hard_delete") await disableAuthUser(input.openId, ctx.user.openId, ctx.user.email ?? null);
    await createAuditLog({ actorId: ctx.user.openId, actorEmail: ctx.user.email ?? null, action: "user.purge", entityType: "user", entityId: input.openId, beforeJson: { role: target.role, email: target.email }, afterJson: { mode: decision.mode, reason: decision.reason } });
    return { success: true, mode: decision.mode, reason: decision.reason };
  }),
  mergeDuplicateUsers: presidentProcedure.input(z.object({ keepOpenId: z.string().min(1), dropOpenId: z.string().min(1), dropDocId: z.string().min(1).optional() })).mutation(async ({ input, ctx }) => {
    if (input.keepOpenId === input.dropOpenId) return handleSameAccountDedupe(input, ctx);
    const [keepUser, dropUser] = await Promise.all([getUserByOpenId(input.keepOpenId), getUserByOpenId(input.dropOpenId)]);
    assertMergeAllowed(ctx.user, keepUser, dropUser);
    try { await mergeDuplicateUsers(input.keepOpenId, input.dropOpenId); } catch (e: any) { throw new TRPCError({ code: "BAD_REQUEST", message: e?.message || "병합에 실패했습니다." }); }
    await disableAuthUser(input.dropOpenId, ctx.user.openId, ctx.user.email ?? null);
    await createAuditLog({ actorId: ctx.user.openId, actorEmail: ctx.user.email ?? null, action: "user.merge", entityType: "user", entityId: input.keepOpenId, beforeJson: { dropOpenId: input.dropOpenId }, afterJson: { keepOpenId: input.keepOpenId, dropOpenId: input.dropOpenId } });
    return { success: true };
  }),
  purgeLeadPii: presidentProcedure.input(z.object({ consultationId: z.string().min(1), reason: z.string().min(2).max(200) })).mutation(async ({ input, ctx }) => {
    const purgeResult = await purgeLeadImmediately(input.consultationId, { reason: input.reason, actorId: ctx.user.openId });
    await createAuditLog({ actorId: ctx.user.openId, actorEmail: ctx.user.email ?? null, action: "lead.purge_pii", entityType: "consultation", entityId: input.consultationId, entityLabel: purgeResult?.maskedName, afterJson: { reason: input.reason } });
    return { success: true };
  }),
  resendApproval: firebaseAuthedProcedure.mutation(async ({ ctx }) => {
    if (!ctx.user) throw new TRPCError({ code: "UNAUTHORIZED" });
    return (await import("../db/approvalRequest.js")).requestApprovalOnce(ctx.user);
  }),
  setOnboardingDone: firebaseAuthedProcedure.mutation(async ({ ctx }) => {
    if (!ctx.user) throw new TRPCError({ code: "UNAUTHORIZED" });
    await (await import("../_core/firestore.js")).firestore.collection("users").doc(ctx.user.openId).update({ onboardingDone: true });
    return { success: true };
  }),
});
