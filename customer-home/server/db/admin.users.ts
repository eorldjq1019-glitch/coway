import { Timestamp } from "firebase-admin/firestore";
import { ENV } from "../_core/env.js";
import { firestore } from "../_core/firestore.js";
import { toFirestoreDoc, fromFirestoreDoc } from "./admin.shared.js";

// 감사로그는 auditLogs.ts로 옮겼다. 기존 import 경로를 깨지 않도록 그대로 다시 내보낸다.
export { createAuditLog, listAuditLogs } from "./auditLogs.js";
export type { AuditLog, InsertAuditLog } from "./auditLogs.js";

export type UserRole = "pending" | "rejected" | "revoked" | "resigned" | "agent" | "manager" | "branch_manager" | "president" | "super_admin";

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
    const role: UserRole = isOwner ? "super_admin" : (user.role ?? existing.role ?? "pending");
    const updateData: Record<string, unknown> = {
      role, lastSignedIn: Timestamp.fromDate(user.lastSignedIn ?? now), updatedAt: Timestamp.fromDate(now),
      ...(user.name !== undefined ? { name: user.name ?? null } : {}),
      ...(user.email !== undefined ? { email: user.email ?? null } : {}),
      ...(user.phone !== undefined ? { phone: user.phone ?? null } : {}),
      ...(user.branchId !== undefined ? { branchId: user.branchId ?? null } : {}),
      ...(user.workStatus !== undefined ? { workStatus: user.workStatus ?? null } : {}),
      ...(user.requestedRole !== undefined ? { requestedRole: user.requestedRole ?? null } : {}),
      ...(user.loginMethod !== undefined ? { loginMethod: user.loginMethod ?? null } : {}),
      ...(user.sessionVersion !== undefined ? { sessionVersion: user.sessionVersion } : {}),
    };
    await doc.ref.update(updateData);
  } else {
    const role: UserRole = isOwner ? "super_admin" : (user.role ?? "pending");
    const data = toFirestoreDoc({
      openId: user.openId, name: user.name ?? null, email: user.email ?? null, phone: user.phone ?? null,
      branchId: user.branchId ?? null, workStatus: user.workStatus ?? null,
      requestedRole: user.requestedRole ?? null, loginMethod: user.loginMethod ?? null, role,
      sessionVersion: user.sessionVersion ?? 1, createdAt: user.createdAt ?? now,
      updatedAt: user.updatedAt ?? now, lastSignedIn: user.lastSignedIn ?? now,
    });
    await usersRef.doc(user.openId).set(data, { merge: true });
  }
  clearCache();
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
  if (!snapshot.empty) return fromFirestoreDoc<User>(snapshot.docs[0]);
  // openId 필드가 없는 옛 문서가 있다. 화면(toPublicUser)은 그럴 때 문서 ID를
  // openId 자리에 넣어 보내므로 여기서도 문서 ID로 한 번 더 찾는다.
  // 이게 없어서 승인·거절이 "존재하지 않는 사용자"로 끝나고 대기자가 목록에 남았다.
  const byDocId = await firestore.collection("users").doc(openId).get();
  if (!byDocId.exists) return undefined;
  return fromFirestoreDoc<User>(byDocId);
}

export type PublicUser = {
  id: string; openId: string; email?: string | null; name?: string | null; role: UserRole;
  phone?: string | null; branchId?: string | null; createdAt: Date; approvedAt?: Date | null;
  mfaEnabled: boolean; workStatus?: string | null;
  requestedRole?: string | null; lastSignedIn?: Date | string | null;
  duplicateEmail?: boolean;
};

function toPublicUser(docOrUser: any): PublicUser {
  const d = typeof docOrUser?.data === "function" ? { id: docOrUser.id, ...docOrUser.data() } : (docOrUser || {});
  const createdAt = d.createdAt?.toDate ? d.createdAt.toDate() : (d.createdAt ? new Date(d.createdAt) : new Date());
  const approvedAt = d.approvedAt?.toDate ? d.approvedAt.toDate() : (d.approvedAt ? new Date(d.approvedAt) : null);
  const mfaEnabled = Boolean(d.mfaEnabled ?? d.mfa?.enabled ?? (d.mfa?.secretEnc != null));
  return {
    id: d.id || d.openId || "", openId: d.openId || d.id || "",
    email: d.email ?? null, name: d.name ?? null, role: d.role ?? "pending",
    phone: d.phone ?? null, branchId: d.branchId ?? null,
    createdAt, approvedAt, mfaEnabled,
    workStatus: d.workStatus ?? null, requestedRole: d.requestedRole ?? null,
    lastSignedIn: d.lastSignedIn?.toDate ? d.lastSignedIn.toDate() : (d.lastSignedIn ? new Date(d.lastSignedIn) : null),
    duplicateEmail: Boolean(d.duplicateEmail),
  };
}

let userCache: { users: PublicUser[]; cachedAt: number } | null = null;
function clearCache(): void { userCache = null; }

/**
 * @param skipCache 승인 센터처럼 방금 바꾼 결과를 바로 봐야 하는 화면에서 켠다.
 *   캐시는 인스턴스마다 따로 있어서, 서버리스에서는 권한을 바꾼 인스턴스와
 *   목록을 다시 읽는 인스턴스가 달라 최대 60초 동안 옛 목록이 보인다.
 *   그동안 승인·거절한 사람이 대기자 목록에 그대로 남아 있는 것처럼 보인다.
 */
export async function listUsers(includeHiddenDev = false, skipCache = false): Promise<PublicUser[]> {
  const now = Date.now();
  if (!skipCache && userCache && now - userCache.cachedAt < 60_000) {
    const cached = userCache.users;
    return includeHiddenDev ? cached : cached.filter((u) => u.role !== "super_admin");
  }

  let users: PublicUser[] = [];
  try {
    const snapshot = await firestore.collection("users")
      // rejected 를 빼면 승인 화면의 "거절 / 퇴사자 목록"이 항상 비고,
      // 거절한 계정을 되돌릴 방법이 없어진다.
      .where("role", "in", ["agent", "manager", "branch_manager", "president", "super_admin", "pending", "rejected", "revoked", "resigned"]).limit(200).get();
    users = snapshot.docs.map((doc) => toPublicUser(doc));
  } catch {
    const snapshot = await firestore.collection("users").limit(200).get();
    users = snapshot.docs.map((doc) => toPublicUser(doc));
  }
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
  return includeHiddenDev ? users : users.filter((u) => u.role !== "super_admin");
}

listUsers.toPublicUser = toPublicUser;
listUsers.clearCache = clearCache;

export async function listAssignees(): Promise<Assignee[]> {
  const users = await listUsers(false);
  return users
    .filter((u) => u.role !== "pending" && u.role !== "rejected")
    .map((u) => ({
      id: u.openId || u.id, openId: u.openId || u.id,
      name: u.name || u.email || "상담원", role: u.role,
      status: u.workStatus || "active", branchId: u.branchId ?? null,
    }));
}

export async function updateUserRole(openId: string, role: UserRole): Promise<void> {
  const usersRef = firestore.collection("users");
  if (role === "super_admin") throw new Error("최고관리자 권한으로의 직접 승격은 허용되지 않습니다.");

  // 한 사람에게 문서가 둘 이상일 수 있다(고객앱·파트너스앱이 같은 users 컬렉션을 쓴다).
  // limit(1)로 한 쪽만 바꾸면 나머지가 계속 pending으로 남아 승인 목록에 다시 나타난다.
  const snapshot = await usersRef.where("openId", "==", openId).get();
  const refs = snapshot.docs.map((d) => ({ ref: d.ref, data: d.data() as { role?: UserRole } }));

  if (refs.length === 0) {
    // openId 필드가 없는 옛 문서는 문서 ID로 찾는다.
    const docSnap = await usersRef.doc(openId).get();
    if (!docSnap.exists) throw new Error("User not found");
    refs.push({ ref: docSnap.ref, data: docSnap.data() as { role?: UserRole } });
  }

  // 한 문서라도 개발자 계정이면 아무것도 바꾸지 않는다(부분 적용 방지).
  if (refs.some((r) => r.data?.role === "super_admin")) {
    throw new Error("개발자(시스템 총괄) 계정의 권한은 변경할 수 없습니다.");
  }

  const updatedAt = Timestamp.fromDate(new Date());
  for (const r of refs) {
    await r.ref.update({ role, updatedAt });
  }
  clearCache();
}
