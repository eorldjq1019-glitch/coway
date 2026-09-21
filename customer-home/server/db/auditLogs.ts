import { Timestamp } from "firebase-admin/firestore";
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
