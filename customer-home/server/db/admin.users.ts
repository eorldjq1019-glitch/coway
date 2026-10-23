import { Timestamp, FieldValue } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { ENV } from "../_core/env.js";
import { firestore } from "../_core/firestore.js";
import { toFirestoreDoc, fromFirestoreDoc } from "./admin.shared.js"; import { isSystemUser } from "../../shared/testAccount.js";
import { reassignLeads } from "./userMergeLeads.js"; import { sanitizeUserRecord, deleteAuthSecretsDoc } from "./authSecrets.js";
export { createAuditLog, listAuditLogs, type AuditLog, type InsertAuditLog } from "./auditLogs.js";

export type UserRole = "pending" | "rejected" | "revoked" | "resigned" | "agent" | "manager" | "branch_manager" | "president" | "super_admin";
export type User = { id: string; openId: string; name?: string | null; email?: string | null; phone?: string | null; branchId?: string | null; workStatus?: string | null; requestedRole?: "agent" | "manager" | null; sessionVersion?: number; sessionInvalidatedAt?: number | null; loginMethod?: string | null; role: UserRole; createdAt: Date; updatedAt: Date; lastSignedIn: Date; assignPauseFrom?: string | null; assignPausedUntil?: string | null; };
export type InsertUser = { id?: string; openId: string; name?: string | null; email?: string | null; phone?: string | null; branchId?: string | null; workStatus?: string | null; requestedRole?: "agent" | "manager" | null; sessionVersion?: number; sessionInvalidatedAt?: number | null; loginMethod?: string | null; role?: UserRole; createdAt?: Date; updatedAt?: Date; lastSignedIn?: Date; assignPauseFrom?: string | null; assignPausedUntil?: string | null; };
export type Assignee = { id: string; openId: string; name: string; role: UserRole; status: string; branchId?: string | null };
export type PublicUser = { id: string; openId: string; email?: string | null; name?: string | null; role: UserRole; phone?: string | null; branchId?: string | null; createdAt: Date; approvedAt?: Date | null; mfaEnabled: boolean; workStatus?: string | null; requestedRole?: string | null; lastSignedIn?: Date | string | null; duplicateEmail?: boolean; isPurged?: boolean; systemAccount?: boolean; assignPauseFrom?: string | null; assignPausedUntil?: string | null; };

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const usersRef = firestore.collection("users");
  const snapshot = await usersRef.where("openId", "==", user.openId).limit(1).get();
  const now = new Date(), isOwner = Boolean(ENV.ownerOpenId && user.openId === ENV.ownerOpenId);
  if (!snapshot.empty) {
    const doc = snapshot.docs[0], existing = doc.data() as { role?: UserRole };
    const role: UserRole = isOwner ? "super_admin" : (user.role ?? existing.role ?? "pending");
    await doc.ref.update({
      role, updatedAt: Timestamp.fromDate(now),
      ...(user.lastSignedIn !== undefined ? { lastSignedIn: user.lastSignedIn ? Timestamp.fromDate(user.lastSignedIn) : null } : {}),
      ...(user.name !== undefined ? { name: user.name ?? null } : {}),
      ...(user.email !== undefined ? { email: user.email ?? null } : {}),
      ...(user.phone !== undefined ? { phone: user.phone ?? null } : {}),
      ...(user.branchId !== undefined ? { branchId: user.branchId ?? null } : {}),
      ...(user.workStatus !== undefined ? { workStatus: user.workStatus ?? null } : {}),
      ...(user.requestedRole !== undefined ? { requestedRole: user.requestedRole ?? null } : {}),
      ...(user.loginMethod !== undefined ? { loginMethod: user.loginMethod ?? null } : {}),
      ...(user.sessionVersion !== undefined ? { sessionVersion: user.sessionVersion } : {}),
      ...(user.sessionInvalidatedAt !== undefined ? { sessionInvalidatedAt: user.sessionInvalidatedAt } : {}),
      ...(user.assignPauseFrom !== undefined ? { assignPauseFrom: user.assignPauseFrom ?? null } : {}), ...(user.assignPausedUntil !== undefined ? { assignPausedUntil: user.assignPausedUntil ?? null } : {}),
    });
  } else {
    const role: UserRole = isOwner ? "super_admin" : (user.role ?? "pending");
    await usersRef.doc(user.openId).set(toFirestoreDoc({
      openId: user.openId, name: user.name ?? null, email: user.email ?? null, phone: user.phone ?? null,
      branchId: user.branchId ?? null, workStatus: user.workStatus ?? null,
      requestedRole: user.requestedRole ?? null, loginMethod: user.loginMethod ?? null, role,
      sessionVersion: user.sessionVersion ?? 1, sessionInvalidatedAt: user.sessionInvalidatedAt ?? null,
      createdAt: user.createdAt ?? now, updatedAt: user.updatedAt ?? now, lastSignedIn: user.lastSignedIn ?? now,
    }), { merge: true });
  }
  clearCache();
}

export async function bumpSessionVersion(userId: string): Promise<number> {
  const usersRef = firestore.collection("users");
  let docRef = usersRef.doc(userId), snap = await docRef.get();
  if (!snap.exists) {
    const q = await usersRef.where("openId", "==", userId).limit(1).get();
    if (!q.empty) { docRef = q.docs[0].ref; snap = q.docs[0]; }
    else throw new TRPCError({ code: "NOT_FOUND", message: "세션을 무효화할 사용자를 찾을 수 없습니다." });
  }
  const next = ((snap.data()?.sessionVersion as number | undefined) ?? 1) + 1;
  const now = new Date();
  await docRef.update({ sessionVersion: next, sessionInvalidatedAt: now.getTime(), updatedAt: Timestamp.fromDate(now) });
  return next;
}

export async function getUserByOpenId(openId: string): Promise<User | undefined> {
  const snapshot = await firestore.collection("users").where("openId", "==", openId).limit(1).get();
  const doc = !snapshot.empty ? snapshot.docs[0] : await firestore.collection("users").doc(openId).get();
  const user = (!snapshot.empty || doc?.exists) ? fromFirestoreDoc<User>(doc) : null;
  return user ? sanitizeUserRecord(user) : undefined;
}

function toPublicUser(docOrUser: any): PublicUser {
  const d = typeof docOrUser?.data === "function" ? { id: docOrUser.id, ...docOrUser.data() } : (docOrUser || {});
  return {
    id: d.id || d.openId || "", openId: d.openId || d.id || "",
    email: d.email ?? null, name: d.name ?? null, role: d.role ?? "pending",
    phone: d.phone ?? null, branchId: d.branchId ?? null,
    createdAt: d.createdAt?.toDate ? d.createdAt.toDate() : (d.createdAt ? new Date(d.createdAt) : new Date()),
    approvedAt: d.approvedAt?.toDate ? d.approvedAt.toDate() : (d.approvedAt ? new Date(d.approvedAt) : null),
    mfaEnabled: Boolean(d.mfa ? d.mfa.enabled : d.mfaEnabled),
    workStatus: d.workStatus ?? null, requestedRole: d.requestedRole ?? null,
    lastSignedIn: d.lastSignedIn?.toDate ? d.lastSignedIn.toDate() : (d.lastSignedIn ? new Date(d.lastSignedIn) : null),
    duplicateEmail: Boolean(d.duplicateEmail), isPurged: Boolean(d.isPurged),
    ...(isSystemUser(d) ? { systemAccount: true } : {}),
    assignPauseFrom: typeof d.assignPauseFrom === "string" ? d.assignPauseFrom : null, assignPausedUntil: typeof d.assignPausedUntil === "string" ? d.assignPausedUntil : null,
  };
}

let userCache: { users: PublicUser[]; cachedAt: number } | null = null;
export function clearCache(): void { userCache = null; }

export async function listUsers(includeHiddenDev = false, skipCache = false): Promise<PublicUser[]> {
  const now = Date.now();
  if (!skipCache && userCache && now - userCache.cachedAt < 60_000) {
    const cached = userCache.users;
    return includeHiddenDev ? cached.filter((u) => !u.systemAccount) : cached.filter((u) => u.role !== "super_admin" && !u.systemAccount);
  }
  let users: PublicUser[] = [];
  try {
    const snapshot = await firestore.collection("users")
      .where("role", "in", ["agent", "manager", "branch_manager", "president", "super_admin", "pending", "rejected", "revoked", "resigned"]).limit(1000).get();
    users = snapshot.docs.map((doc) => toPublicUser(doc));
  } catch {
    users = (await firestore.collection("users").limit(1000).get()).docs.map((doc) => toPublicUser(doc));
  }
  if (users.length >= 1000) console.warn("[listUsers] 1000명 상한 도달 — 일부 직원이 목록에서 빠질 수 있음");
  const emailCounts = new Map<string, number>();
  for (const u of users) {
    const em = u.email?.trim().toLowerCase();
    if (em) emailCounts.set(em, (emailCounts.get(em) ?? 0) + 1);
  }
  for (const u of users) {
    const em = u.email?.trim().toLowerCase();
    u.duplicateEmail = Boolean(em && (emailCounts.get(em) ?? 0) > 1);
  }
  userCache = { users, cachedAt: now };
  return includeHiddenDev ? users.filter((u) => !u.systemAccount) : users.filter((u) => u.role !== "super_admin" && !u.systemAccount);
}

listUsers.toPublicUser = toPublicUser;
listUsers.clearCache = clearCache;

export async function listAssignees(): Promise<Assignee[]> {
  const users = await listUsers(false);
  const byOpenId = new Map<string, typeof users[0]>();
  for (const u of users) {
    if (u.role === "pending" || u.role === "rejected") continue;
    const key = u.openId || u.id;
    if (!byOpenId.has(key) || u.id === key) byOpenId.set(key, u);
  }
  return Array.from(byOpenId.values()).map((u) => ({
    id: u.openId || u.id, openId: u.openId || u.id, name: u.name || u.email || "상담원",
    role: u.role, status: u.workStatus || "active", branchId: u.branchId ?? null,
  }));
}

export async function updateUserRole(openId: string, role: UserRole): Promise<void> {
  const usersRef = firestore.collection("users");
  if (role === "super_admin") throw new Error("최고관리자 권한으로의 직접 승격은 허용되지 않습니다.");
  const snapshot = await usersRef.where("openId", "==", openId).get();
  const refs = snapshot.docs.map((d) => ({ ref: d.ref, data: d.data() as { role?: UserRole } }));
  if (refs.length === 0) {
    const docSnap = await usersRef.doc(openId).get();
    if (!docSnap.exists) throw new Error("User not found");
    refs.push({ ref: docSnap.ref, data: docSnap.data() as { role?: UserRole } });
  }
  if (refs.some((r) => r.data?.role === "super_admin")) throw new Error("개발자(시스템 총괄) 계정의 권한은 변경할 수 없습니다.");
  const updatedAt = Timestamp.fromDate(new Date());
  for (const r of refs) await r.ref.update({ role, updatedAt });
  clearCache();
}
export async function countUserActivity(openId: string): Promise<number> {
  const [cSnap, aSnap] = await Promise.all([
    firestore.collection("consultationRequests").where("assigneeId", "==", openId).limit(1).get(),
    firestore.collection("auditLogs").where("actorId", "==", openId).limit(1).get(),
  ]);
  return (cSnap?.docs?.length ?? 0) + (aSnap?.docs?.length ?? 0);
}

export async function purgeUser(openId: string, mode: "hard_delete" | "anonymize"): Promise<void> {
  const usersRef = firestore.collection("users");
  const snap = await usersRef.where("openId", "==", openId).get();
  const refs = snap.docs.map((d) => d.ref);
  const docRef = usersRef.doc(openId), byId = await docRef.get();
  if (byId.exists && !refs.some((r) => r.id === openId)) refs.push(docRef as any);

  await deleteAuthSecretsDoc(openId);
  if (mode === "hard_delete") {
    await Promise.all(refs.map((r) => (r.delete ? r.delete() : usersRef.doc(r.id).delete())));
  } else {
    const now = new Date();
    const updateData = { name: "***", email: null, phone: null, role: "resigned" as UserRole, isPurged: true, mfa: FieldValue.delete(), mfaEnabled: false, purgedAt: Timestamp.fromDate(now), updatedAt: Timestamp.fromDate(now) };
    await Promise.all(refs.map((r) => r.update(updateData)));
  }
  clearCache();
}

export async function mergeDuplicateUsers(keepOpenId: string, dropOpenId: string): Promise<void> {
  if (keepOpenId === dropOpenId) throw new Error("동일한 계정은 병합할 수 없습니다.");
  const usersRef = firestore.collection("users");
  const [keepUser, dropUser] = await Promise.all([getUserByOpenId(keepOpenId), getUserByOpenId(dropOpenId)]);
  if (!keepUser || !dropUser) throw new Error("병합할 사용자를 찾을 수 없습니다.");
  const kEm = keepUser.email?.trim().toLowerCase(), dEm = dropUser.email?.trim().toLowerCase();
  if (!kEm || !dEm || kEm !== dEm) throw new Error("이메일이 일치하는 계정만 병합할 수 있습니다.");

  const patch: Record<string, unknown> = {};
  if (!keepUser.name && dropUser.name) patch.name = dropUser.name;
  if (!keepUser.phone && dropUser.phone) patch.phone = dropUser.phone;
  if (!keepUser.branchId && dropUser.branchId) patch.branchId = dropUser.branchId;
  if (Object.keys(patch).length > 0) {
    const kSnap = await usersRef.where("openId", "==", keepOpenId).get();
    const kRefs = kSnap.docs.length ? kSnap.docs.map((d) => d.ref) : [usersRef.doc(keepOpenId)];
    await Promise.all(kRefs.map((r) => r.update(patch)));
  }

  await reassignLeads(dropOpenId, keepOpenId);
  await purgeUser(dropOpenId, "hard_delete");
  clearCache();
}
