import { Timestamp, FieldPath } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { toFirestoreDoc, fromFirestoreDoc } from "./admin.shared.js";

/**
 * WORM 감사로그. 추가만 하고 수정 불가. 365일 경과 문서는 R2 이관·검증 후 삭제(5년 보관, 사장님 정책 2026-09-12).
 * 사용자 관리와는 별개 책임이라 admin.users.ts에서 떼어냈다.
 */
export type AuditLog = {
  id: string; actorId: string; actorEmail?: string | null; action: string;
  entityType: string; entityId?: string | null; entityLabel?: string | null; beforeJson?: unknown | null;
  afterJson?: unknown | null; createdAt: Date;
};

export type InsertAuditLog = Omit<AuditLog, "id" | "createdAt"> & { id?: string; createdAt?: Date };

export async function createAuditLog(input: InsertAuditLog): Promise<void> {
  const docData: Record<string, unknown> = {
    actorId: input.actorId, actorEmail: input.actorEmail ?? null, action: input.action,
    entityType: input.entityType, entityId: input.entityId ?? null, beforeJson: input.beforeJson ?? null,
    afterJson: input.afterJson ?? null, createdAt: input.createdAt ?? new Date(),
  };
  if (input.entityLabel) docData.entityLabel = input.entityLabel;
  await firestore.collection("auditLogs").add(toFirestoreDoc(docData));
}

export async function listAuditLogs(filters: { actorId?: string; actorEmail?: string; action?: string; entityType?: string; from?: Date; to?: Date; before?: Date; beforeId?: string; limit?: number } = {}): Promise<AuditLog[]> {
  let actorId = filters.actorId;
  if (filters.actorEmail) {
    // 새 색인 없이: 이메일 → users 에서 openId 를 찾아 actorId 조건으로 질의
    const found = await firestore.collection("users").where("email", "==", filters.actorEmail.trim().toLowerCase()).limit(1).get();
    const userDoc = found.docs[0];
    if (!userDoc) return [];
    actorId = (userDoc.data()?.openId as string | undefined) ?? userDoc.id;
  }
  let query: FirebaseFirestore.Query = firestore.collection("auditLogs");
  if (actorId) query = query.where("actorId", "==", actorId);
  if (filters.action) query = query.where("action", "==", filters.action);
  if (filters.entityType) query = query.where("entityType", "==", filters.entityType);
  if (filters.from) query = query.where("createdAt", ">=", Timestamp.fromDate(filters.from));
  if (filters.to) query = query.where("createdAt", "<=", Timestamp.fromDate(filters.to));
  query = query.orderBy("createdAt", "desc").orderBy(FieldPath.documentId(), "desc");
  if (filters.before && filters.beforeId) {
    query = query.startAfter(Timestamp.fromDate(filters.before), filters.beforeId);
  } else if (filters.before) {
    query = query.startAfter(Timestamp.fromDate(filters.before));
  }
  const snapshot = await query.limit(filters.limit ?? 100).get();
  return snapshot.docs.map((doc) => fromFirestoreDoc<AuditLog>(doc));
}

export async function listAuditLogsSince(
  since: Date,
  limit = 2000
): Promise<Array<{ actorId: string; actorEmail: string | null; action: string; createdAt: Date }>> {
  const snapshot = await firestore
    .collection("auditLogs")
    .where("createdAt", ">=", since)
    .orderBy("createdAt", "desc")
    .limit(limit)
    .get();
  return snapshot.docs.map((doc) => {
    const data = doc.data();
    const raw = data.createdAt;
    const createdAt =
      raw && typeof raw.toDate === "function"
        ? raw.toDate()
        : raw instanceof Date
          ? raw
          : new Date(raw ?? 0);
    return {
      actorId: String(data.actorId ?? ""),
      actorEmail: (data.actorEmail as string | null | undefined) ?? null,
      action: String(data.action ?? ""),
      createdAt,
    };
  });
}
