import { Timestamp } from "firebase-admin/firestore";
import { ENV } from "../_core/env.js";
import { firestore } from "../_core/firestore.js";

export type UserRole = "pending" | "rejected" | "agent" | "manager" | "president" | "developer" | "super_admin";
export type User = {
  id: string; openId: string; name?: string | null; email?: string | null; phone?: string | null;
  branchId?: string | null; workStatus?: string | null;
  requestedRole?: "agent" | "manager" | null;
  sessionVersion?: number;
  loginMethod?: string | null; role: UserRole; createdAt: Date; updatedAt: Date; lastSignedIn: Date;
};
export type InsertUser = {
  id?: string; openId: string; name?: string | null; email?: string | null; phone?: string | null;
  branchId?: string | null; workStatus?: string | null;
  requestedRole?: "agent" | "manager" | null;
  sessionVersion?: number;
  loginMethod?: string | null; role?: UserRole; createdAt?: Date; updatedAt?: Date; lastSignedIn?: Date;
};

export type AuditLog = {
  id: string; actorId: string; actorEmail?: string | null; action: string;
  entityType: string; entityId?: string | null; beforeJson?: unknown | null; afterJson?: unknown | null; createdAt: Date;
};
export type InsertAuditLog = Omit<AuditLog, "id" | "createdAt"> & { id?: string; createdAt?: Date };

export type ScheduledPublicationStatus = "scheduled" | "completed" | "cancelled" | "failed";
export type ScheduledPublication = { id: string; taskUid: string; sceneId: string; productIds: string[]; publishAt: Date; timezone: string; status: ScheduledPublicationStatus; createdBy: string; createdAt: Date };
export type InsertScheduledPublication = Omit<ScheduledPublication, "id" | "createdAt"> & { id?: string; timezone?: string; status?: ScheduledPublicationStatus; createdAt?: Date };

export type ScheduledPublicationRunStatus = "running" | "completed" | "failed" | "retrying";
export type ScheduledPublicationRun = { id: string; taskUid: string; sceneId: string; status: ScheduledPublicationRunStatus; attempt: number; errorMessage?: string | null; startedAt: Date; finishedAt?: Date | null };
export type InsertScheduledPublicationRun = Omit<ScheduledPublicationRun, "id" | "startedAt"> & { id?: string; attempt?: number; startedAt?: Date };

export type PublicationVersionStatus = "draft" | "pending_review" | "approved" | "published" | "rolled_back";
export type PublicationVersion = {
  id: string; sceneId: string; versionNo: number; status: PublicationVersionStatus;
  productIds: string[]; createdBy: string; approvedBy?: string | null; createdAt: Date; publishedAt?: Date | null;
};
export type InsertPublicationVersion = Omit<PublicationVersion, "id" | "createdAt"> & { id?: string; createdAt?: Date };

export type OperatorNotification = {
  id: string; recipientId: string; type: string; title: string; message: string;
  entityType?: string | null; entityId?: string | null; readAt?: Date | null; createdAt: Date;
};
export type InsertOperatorNotification = Omit<OperatorNotification, "id" | "createdAt"> & { id?: string; createdAt?: Date };

export type OperationNote = { id: string; entityType: string; entityId: string; authorId: string; body: string; acknowledgedBy?: string | null; acknowledgedAt?: Date | null; createdAt: Date; updatedAt: Date };
export type InsertOperationNote = Omit<OperationNote, "id" | "createdAt" | "updatedAt"> & { id?: string; createdAt?: Date; updatedAt?: Date };

export type SystemConfiguration = { key: string; valueJson: unknown; isSecret: number; updatedBy: string; updatedAt: Date };
export type InsertSystemConfiguration = { key: string; valueJson: unknown; isSecret?: number; updatedBy: string; updatedAt?: Date };

function toFirestoreDoc<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val === undefined) continue;
    if (val instanceof Date) result[key] = Timestamp.fromDate(val);
    else if (val !== null && typeof val === "object" && !Array.isArray(val) && !(val instanceof Timestamp)) {
      result[key] = toFirestoreDoc(val as Record<string, unknown>);
    } else result[key] = val;
  }
  return result;
}

function fromFirestoreDoc<T>(doc: FirebaseFirestore.DocumentSnapshot): T {
  const data = doc.data() ?? {};
  const convert = (val: unknown): unknown => {
    if (!val) return val;
    if (val instanceof Timestamp || typeof (val as { toDate?: unknown }).toDate === "function") {
      return (val as Timestamp).toDate();
    }
    if (Array.isArray(val)) return val.map(convert);
    if (typeof val === "object") {
      const res: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) res[k] = convert(v);
      return res;
    }
    return val;
  };
  return { id: doc.id, ...(convert(data) as Record<string, unknown>) } as T;
}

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
      role,
      lastSignedIn: Timestamp.fromDate(user.lastSignedIn ?? now),
      updatedAt: Timestamp.fromDate(now),
    };
    if (user.name !== undefined) updateData.name = user.name ?? null;
    if (user.email !== undefined) updateData.email = user.email ?? null;
    if (user.phone !== undefined) updateData.phone = user.phone ?? null;
    if (user.requestedRole !== undefined) updateData.requestedRole = user.requestedRole ?? null;
    if (user.loginMethod !== undefined) updateData.loginMethod = user.loginMethod ?? null;
    if (user.sessionVersion !== undefined) updateData.sessionVersion = user.sessionVersion;
    await doc.ref.update(updateData);
  } else {
    const role: UserRole = isOwner
      ? "developer"
      : (user.role ?? "pending");
    await usersRef.add(toFirestoreDoc({
      openId: user.openId, name: user.name ?? null, email: user.email ?? null, phone: user.phone ?? null,
      requestedRole: user.requestedRole ?? null,
      loginMethod: user.loginMethod ?? null, role,
      sessionVersion: user.sessionVersion ?? 1,
      createdAt: user.createdAt ?? now, updatedAt: user.updatedAt ?? now, lastSignedIn: user.lastSignedIn ?? now,
    }));
  }
}

export async function bumpSessionVersion(userId: string): Promise<number> {
  const usersRef = firestore.collection("users");
  let docRef = usersRef.doc(userId);
  let snap = await docRef.get();
  if (!snap.exists) {
    const q = await usersRef.where("openId", "==", userId).limit(1).get();
    if (!q.empty) {
      docRef = q.docs[0].ref;
      snap = q.docs[0];
    } else {
      throw new Error("User not found for bumpSessionVersion");
    }
  }
  const current = (snap.data()?.sessionVersion as number | undefined) ?? 1;
  const next = current + 1;
  await docRef.update({
    sessionVersion: next,
    updatedAt: Timestamp.fromDate(new Date()),
  });
  return next;
}

export async function getUserByOpenId(openId: string): Promise<User | undefined> {
  const snapshot = await firestore.collection("users").where("openId", "==", openId).limit(1).get();
  if (snapshot.empty) return undefined;
  return fromFirestoreDoc<User>(snapshot.docs[0]);
}

export async function listUsers(includeHiddenDev = false): Promise<User[]> {
  const snapshot = await firestore.collection("users").orderBy("createdAt", "desc").get();
  const users = snapshot.docs.map((doc) => fromFirestoreDoc<User>(doc));
  if (includeHiddenDev) return users;
  // Stealth Mode: 일반 사장님/운영진에게는 developer/super_admin 계정 완전 은닉
  return users.filter((u) => u.role !== "developer" && u.role !== "super_admin");
}

export type Assignee = { id: string; openId: string; name: string; role: UserRole; status: string };

export async function listAssignees(): Promise<Assignee[]> {
  const users = await listUsers(false);
  return users
    .filter((u) => u.role !== "pending" && u.role !== "rejected")
    .map((u) => ({
      id: u.openId || u.id, openId: u.openId || u.id,
      name: u.name || u.email || "상담원",
      role: u.role, status: u.workStatus || "active",
    }));
}

export async function updateUserRole(openId: string, role: UserRole): Promise<void> {
  const snapshot = await firestore.collection("users").where("openId", "==", openId).limit(1).get();
  if (snapshot.empty) throw new Error("User not found");
  const existing = snapshot.docs[0].data() as { role?: UserRole };
  
  // 개발자 계정 불변 락 (Immutable Guard)
  if (existing.role === "developer" || existing.role === "super_admin") {
    throw new Error("개발자(시스템 총괄) 계정의 권한은 변경할 수 없습니다.");
  }
  if (role === "super_admin") {
    throw new Error("최고관리자 권한으로의 직접 승격은 허용되지 않습니다.");
  }

  await snapshot.docs[0].ref.update({
    role,
    updatedAt: Timestamp.fromDate(new Date()),
  });
}

export async function createAuditLog(input: InsertAuditLog): Promise<void> {
  await firestore.collection("auditLogs").add(toFirestoreDoc({
    actorId: input.actorId, actorEmail: input.actorEmail ?? null, action: input.action,
    entityType: input.entityType, entityId: input.entityId ?? null, beforeJson: input.beforeJson ?? null,
    afterJson: input.afterJson ?? null, createdAt: input.createdAt ?? new Date(),
  }));
}

export async function listAuditLogs(filters: {
  actorId?: string; action?: string; entityType?: string; from?: Date; to?: Date; limit?: number;
} = {}): Promise<AuditLog[]> {
  let query: FirebaseFirestore.Query = firestore.collection("auditLogs");
  if (filters.actorId) query = query.where("actorId", "==", filters.actorId);
  if (filters.action) query = query.where("action", "==", filters.action);
  if (filters.entityType) query = query.where("entityType", "==", filters.entityType);
  if (filters.from) query = query.where("createdAt", ">=", Timestamp.fromDate(filters.from));
  if (filters.to) query = query.where("createdAt", "<=", Timestamp.fromDate(filters.to));
  query = query.orderBy("createdAt", "desc").limit(filters.limit ?? 100);
  const snapshot = await query.get();
  return snapshot.docs.map((doc) => fromFirestoreDoc<AuditLog>(doc));
}

export async function createScheduledPublication(input: InsertScheduledPublication): Promise<InsertScheduledPublication> {
  await firestore.collection("scheduledPublications").add(toFirestoreDoc({
    taskUid: input.taskUid, sceneId: input.sceneId, productIds: input.productIds, publishAt: input.publishAt,
    timezone: input.timezone ?? "Asia/Seoul", status: input.status ?? "scheduled", createdBy: input.createdBy,
    createdAt: input.createdAt ?? new Date(),
  }));
  return input;
}

export async function listScheduledPublications(createdBy?: string): Promise<ScheduledPublication[]> {
  let query: FirebaseFirestore.Query = firestore.collection("scheduledPublications");
  if (createdBy) query = query.where("createdBy", "==", createdBy);
  query = query.orderBy("publishAt", "desc");
  const snapshot = await query.get();
  return snapshot.docs.map((doc) => fromFirestoreDoc<ScheduledPublication>(doc));
}

export async function getScheduledPublicationByTaskUid(taskUid: string): Promise<ScheduledPublication | null> {
  const snapshot = await firestore.collection("scheduledPublications").where("taskUid", "==", taskUid).limit(1).get();
  if (snapshot.empty) return null;
  return fromFirestoreDoc<ScheduledPublication>(snapshot.docs[0]);
}

export async function updateScheduledPublicationStatus(
  taskUid: string, status: ScheduledPublicationStatus, publishAt?: Date
): Promise<void> {
  const snapshot = await firestore.collection("scheduledPublications").where("taskUid", "==", taskUid).limit(1).get();
  if (snapshot.empty) return;
  const updateData: Record<string, unknown> = { status };
  if (publishAt) updateData.publishAt = Timestamp.fromDate(publishAt);
  await snapshot.docs[0].ref.update(updateData);
}

export async function addScheduledPublicationRun(input: InsertScheduledPublicationRun): Promise<void> {
  await firestore.collection("scheduledPublicationRuns").add(toFirestoreDoc({
    taskUid: input.taskUid, sceneId: input.sceneId, status: input.status, attempt: input.attempt ?? 1,
    errorMessage: input.errorMessage ?? null, startedAt: input.startedAt ?? new Date(), finishedAt: input.finishedAt ?? null,
  }));
}

export async function listScheduledPublicationRuns(taskUid?: string): Promise<ScheduledPublicationRun[]> {
  let query: FirebaseFirestore.Query = firestore.collection("scheduledPublicationRuns");
  if (taskUid) query = query.where("taskUid", "==", taskUid);
  query = query.orderBy("startedAt", "desc");
  const snapshot = await query.get();
  return snapshot.docs.map((doc) => fromFirestoreDoc<ScheduledPublicationRun>(doc));
}

export async function updateScheduledPublicationRun(
  id: string | number, patch: Partial<InsertScheduledPublicationRun>
): Promise<void> {
  await firestore.collection("scheduledPublicationRuns").doc(String(id)).update(toFirestoreDoc(patch as Record<string, unknown>));
}

export async function createPublicationVersion(input: InsertPublicationVersion): Promise<void> {
  await firestore.collection("publicationVersions").add(toFirestoreDoc({
    sceneId: input.sceneId, versionNo: input.versionNo, status: input.status, productIds: input.productIds,
    createdBy: input.createdBy, approvedBy: input.approvedBy ?? null, createdAt: input.createdAt ?? new Date(),
    publishedAt: input.publishedAt ?? null,
  }));
}

export async function listPublicationVersions(sceneId?: string): Promise<PublicationVersion[]> {
  let query: FirebaseFirestore.Query = firestore.collection("publicationVersions");
  if (sceneId) query = query.where("sceneId", "==", sceneId);
  query = query.orderBy("createdAt", "desc");
  const snapshot = await query.get();
  return snapshot.docs.map((doc) => fromFirestoreDoc<PublicationVersion>(doc));
}

export async function updatePublicationVersionStatus(
  id: string | number, status: PublicationVersionStatus, actorId?: string
): Promise<void> {
  const updateData: Record<string, unknown> = { status };
  if (actorId) updateData.approvedBy = actorId;
  if (status === "published") updateData.publishedAt = Timestamp.fromDate(new Date());
  await firestore.collection("publicationVersions").doc(String(id)).update(updateData);
}

export async function createOperatorNotification(input: InsertOperatorNotification): Promise<void> {
  await firestore.collection("operatorNotifications").add(toFirestoreDoc({
    recipientId: input.recipientId, type: input.type, title: input.title, message: input.message,
    entityType: input.entityType ?? null, entityId: input.entityId ?? null, readAt: input.readAt ?? null,
    createdAt: input.createdAt ?? new Date(),
  }));
}

export async function listOperatorNotifications(recipientId: string): Promise<OperatorNotification[]> {
  const snapshot = await firestore
    .collection("operatorNotifications")
    .where("recipientId", "==", recipientId)
    .orderBy("createdAt", "desc")
    .limit(100)
    .get();
  return snapshot.docs.map((doc) => fromFirestoreDoc<OperatorNotification>(doc));
}

export async function markOperatorNotificationRead(id: string | number, recipientId: string): Promise<void> {
  const docRef = firestore.collection("operatorNotifications").doc(String(id));
  const doc = await docRef.get();
  if (!doc.exists) return;
  const data = doc.data();
  if (data?.recipientId === recipientId) {
    await docRef.update({ readAt: Timestamp.fromDate(new Date()) });
  }
}

export async function createOperationNote(input: InsertOperationNote): Promise<void> {
  const now = new Date();
  await firestore.collection("operationNotes").add(toFirestoreDoc({
    entityType: input.entityType, entityId: input.entityId, authorId: input.authorId,
    body: input.body, createdAt: input.createdAt ?? now, updatedAt: input.updatedAt ?? now,
  }));
}

export async function listOperationNotes(entityType: string, entityId: string): Promise<OperationNote[]> {
  const snapshot = await firestore
    .collection("operationNotes")
    .where("entityType", "==", entityType)
    .where("entityId", "==", entityId)
    .orderBy("createdAt", "desc")
    .get();
  return snapshot.docs.map((doc) => fromFirestoreDoc<OperationNote>(doc));
}

export async function getSystemConfig(key: string): Promise<SystemConfiguration | null> {
  const doc = await firestore.collection("systemConfigurations").doc(key).get();
  if (!doc.exists) return null;
  const data = fromFirestoreDoc<SystemConfiguration>(doc);
  return { ...data, key: data.key ?? doc.id };
}

export async function setSystemConfig(input: {
  key: string; valueJson: any; isSecret?: number; updatedBy: string;
}): Promise<InsertSystemConfiguration> {
  const values: InsertSystemConfiguration = {
    key: input.key, valueJson: input.valueJson, isSecret: input.isSecret ?? 0,
    updatedBy: input.updatedBy, updatedAt: new Date(),
  };
  await firestore.collection("systemConfigurations").doc(input.key).set(toFirestoreDoc(values as Record<string, unknown>), { merge: true });
  return values;
}

export async function listPublicSystemConfigs(): Promise<{ key: string; valueJson: any }[]> {
  const snapshot = await firestore.collection("systemConfigurations").where("isSecret", "==", 0).get();
  return snapshot.docs.map((doc) => {
    const data = doc.data();
    return { key: (data.key as string | undefined) ?? doc.id, valueJson: data.valueJson };
  });
}

export async function listAllSystemConfigs(): Promise<SystemConfiguration[]> {
  const snapshot = await firestore.collection("systemConfigurations").get();
  return snapshot.docs.map((doc) => {
    const data = fromFirestoreDoc<SystemConfiguration>(doc);
    return { ...data, key: data.key ?? doc.id };
  });
}
