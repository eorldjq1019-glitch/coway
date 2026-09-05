import { Timestamp } from "firebase-admin/firestore";
import { ENV } from "../_core/env.js";
import { firestore } from "../_core/firestore.js";
import { toFirestoreDoc, fromFirestoreDoc } from "./admin.shared.js";

export type UserRole = "pending" | "rejected" | "agent" | "manager" | "president" | "developer" | "super_admin";

export type User = {
  id: string; openId: string; name?: string | null; email?: string | null; phone?: string | null;
  branchId?: string | null; workStatus?: string | null; requestedRole?: "agent" | "manager" | null;
  sessionVersion?: number; loginMethod?: string | null; role: UserRole;
  createdAt: Date; updatedAt: Date; lastSignedIn: Date;
};

export type InsertUser = {
  id?: string; openId: string; name?: string | null; email?: string | null; phone?: string | null;
  branchId?: string | null; workStatus?: string | null; requestedRole?: "agent" | "manager" | null;
  sessionVersion?: number; loginMethod?: string | null; role?: UserRole;
  createdAt?: Date; updatedAt?: Date; lastSignedIn?: Date;
};

export type AuditLog = {
  id: string; actorId: string; actorEmail?: string | null; action: string;
  entityType: string; entityId?: string | null; beforeJson?: unknown | null;
  afterJson?: unknown | null; createdAt: Date;
};

export type InsertAuditLog = Omit<AuditLog, "id" | "createdAt"> & { id?: string; createdAt?: Date };

export type Assignee = { id: string; openId: string; name: string; role: UserRole; status: string };

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const usersRef = firestore.collection("users");
  const snapshot = await usersRef.where("openId", "==", user.openId).limit(1).get();
  const now = new Date();
  const isOwner = Boolean(ENV.ownerOpenId && user.openId === ENV.ownerOpenId);

  if (!snapshot.empty) {
    const doc = snapshot.docs[0];
    const existing = doc.data() as { role?: UserRole };
    const role: UserRole = isOwner
      ? "developer"
      : (user.role ?? existing.role ?? "pending");

    const updateData: Record<string, unknown> = {
      role, lastSignedIn: Timestamp.fromDate(user.lastSignedIn ?? now), updatedAt: Timestamp.fromDate(now),
      ...(user.name !== undefined ? { name: user.name ?? null } : {}),
      ...(user.email !== undefined ? { email: user.email ?? null } : {}),
      ...(user.phone !== undefined ? { phone: user.phone ?? null } : {}),
      ...(user.requestedRole !== undefined ? { requestedRole: user.requestedRole ?? null } : {}),
      ...(user.loginMethod !== undefined ? { loginMethod: user.loginMethod ?? null } : {}),
      ...(user.sessionVersion !== undefined ? { sessionVersion: user.sessionVersion } : {}),
    };
    await doc.ref.update(updateData);
  } else {
    const role: UserRole = isOwner ? "developer" : (user.role ?? "pending");
    await usersRef.add(toFirestoreDoc({
      openId: user.openId, name: user.name ?? null, email: user.email ?? null, phone: user.phone ?? null,
      requestedRole: user.requestedRole ?? null, loginMethod: user.loginMethod ?? null, role,
      sessionVersion: user.sessionVersion ?? 1, createdAt: user.createdAt ?? now,
      updatedAt: user.updatedAt ?? now, lastSignedIn: user.lastSignedIn ?? now,
    }));
  }
}

export async function bumpSessionVersion(userId: string): Promise<number> {
  const usersRef = firestore.collection("users");
  let docRef = usersRef.doc(userId);
  let snap = await docRef.get();
  if (!snap.exists) {
    const q = await usersRef.where("openId", "==", userId).limit(1).get();
    if (!q.empty) { docRef = q.docs[0].ref; snap = q.docs[0]; }
    else throw new Error("User not found for bumpSessionVersion");
  }
  const next = ((snap.data()?.sessionVersion as number | undefined) ?? 1) + 1;
  await docRef.update({ sessionVersion: next, updatedAt: Timestamp.fromDate(new Date()) });
  return next;
}

export async function getUserByOpenId(openId: string): Promise<User | undefined> {
  const snapshot = await firestore.collection("users").where("openId", "==", openId).limit(1).get();
  if (snapshot.empty) return undefined;
  return fromFirestoreDoc<User>(snapshot.docs[0]);
}

export type PublicUser = {
  id: string; openId: string; email?: string | null; name?: string | null; role: UserRole;
  phone?: string | null; branchId?: string | null; createdAt: Date; approvedAt?: Date | null;
  mfaEnabled: boolean; workStatus?: string | null;
  requestedRole?: string | null; lastSignedIn?: Date | string | null;
};

function toPublicUser(docOrUser: any): PublicUser {
  const d = typeof docOrUser?.data === "function" ? { id: docOrUser.id, ...docOrUser.data() } : (docOrUser || {});
  const createdAt = d.createdAt?.toDate ? d.createdAt.toDate() : (d.createdAt ? new Date(d.createdAt) : new Date());
  const approvedAt = d.approvedAt?.toDate ? d.approvedAt.toDate() : (d.approvedAt ? new Date(d.approvedAt) : null);
  const mfaEnabled = Boolean(d.mfaEnabled ?? d.mfa?.enabled ?? (d.mfa?.secretEnc != null));
  return {
    id: d.id || d.openId || "",
    openId: d.openId || d.id || "",
    email: d.email ?? null,
    name: d.name ?? null,
    role: d.role ?? "pending",
    phone: d.phone ?? null,
    branchId: d.branchId ?? null,
    createdAt,
    approvedAt,
    mfaEnabled,
    workStatus: d.workStatus ?? null,
    requestedRole: d.requestedRole ?? null,
    lastSignedIn: d.lastSignedIn?.toDate ? d.lastSignedIn.toDate() : (d.lastSignedIn ? new Date(d.lastSignedIn) : null),
  };
}

let userCache: { users: PublicUser[]; cachedAt: number } | null = null;

export async function listUsers(includeHiddenDev = false): Promise<PublicUser[]> {
  const now = Date.now();
  if (userCache && now - userCache.cachedAt < 60_000) {
    const cached = userCache.users;
    return includeHiddenDev ? cached : cached.filter((u) => u.role !== "developer" && u.role !== "super_admin");
  }

  let users: PublicUser[] = [];
  try {
    const snapshot = await firestore.collection("users")
      .where("role", "in", ["agent", "manager", "president", "developer", "super_admin", "pending"]).limit(200).get();
    users = snapshot.docs.map((doc) => toPublicUser(doc));
    userCache = { users, cachedAt: now };
  } catch {
    const snapshot = await firestore.collection("users").limit(200).get();
    users = snapshot.docs.map((doc) => toPublicUser(doc));
    userCache = { users, cachedAt: now };
  }
  return includeHiddenDev ? users : users.filter((u) => u.role !== "developer" && u.role !== "super_admin");
}

listUsers.toPublicUser = toPublicUser;
listUsers.clearCache = () => { userCache = null; };

export async function listAssignees(): Promise<Assignee[]> {
  const users = await listUsers(false);
  return users
    .filter((u) => u.role !== "pending" && u.role !== "rejected")
    .map((u) => ({
      id: u.openId || u.id,
      openId: u.openId || u.id,
      name: u.name || u.email || "상담원",
      role: u.role,
      status: u.workStatus || "active",
      branchId: u.branchId ?? null,
    }));
}

export async function updateUserRole(openId: string, role: UserRole): Promise<void> {
  const snapshot = await firestore.collection("users").where("openId", "==", openId).limit(1).get();
  if (snapshot.empty) throw new Error("User not found");
  const existing = snapshot.docs[0].data() as { role?: UserRole };
  if (existing.role === "developer" || existing.role === "super_admin") throw new Error("개발자(시스템 총괄) 계정의 권한은 변경할 수 없습니다.");
  if (role === "super_admin") throw new Error("최고관리자 권한으로의 직접 승격은 허용되지 않습니다.");
  await snapshot.docs[0].ref.update({ role, updatedAt: Timestamp.fromDate(new Date()) });
}

export async function createAuditLog(input: InsertAuditLog): Promise<void> {
  await firestore.collection("auditLogs").add(toFirestoreDoc({
    actorId: input.actorId, actorEmail: input.actorEmail ?? null, action: input.action,
    entityType: input.entityType, entityId: input.entityId ?? null, beforeJson: input.beforeJson ?? null,
    afterJson: input.afterJson ?? null, createdAt: input.createdAt ?? new Date(),
  }));
}

export async function listAuditLogs(filters: { actorId?: string; action?: string; entityType?: string; from?: Date; to?: Date; limit?: number } = {}): Promise<AuditLog[]> {
  let query: FirebaseFirestore.Query = firestore.collection("auditLogs");
  if (filters.actorId) query = query.where("actorId", "==", filters.actorId);
  if (filters.action) query = query.where("action", "==", filters.action);
  if (filters.entityType) query = query.where("entityType", "==", filters.entityType);
  if (filters.from) query = query.where("createdAt", ">=", Timestamp.fromDate(filters.from));
  if (filters.to) query = query.where("createdAt", "<=", Timestamp.fromDate(filters.to));
  const snapshot = await query.orderBy("createdAt", "desc").limit(filters.limit ?? 100).get();
  return snapshot.docs.map((doc) => fromFirestoreDoc<AuditLog>(doc));
}
