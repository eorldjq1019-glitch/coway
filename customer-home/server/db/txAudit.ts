import { firestore } from "../_core/firestore.js";
import { toFirestoreDoc } from "./admin.shared.js";
import type { InsertAuditLog } from "./auditLogs.js";

export function txAuditLog(
  tx: FirebaseFirestore.Transaction,
  id: string,
  input: InsertAuditLog
): void {
  const docData: Record<string, unknown> = {
    actorId: input.actorId,
    actorEmail: input.actorEmail ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    beforeJson: input.beforeJson ?? null,
    afterJson: input.afterJson ?? null,
    createdAt: input.createdAt ?? new Date(),
  };
  if (input.entityLabel) docData.entityLabel = input.entityLabel;
  const docRef = firestore.collection("auditLogs").doc(id);
  tx.create(docRef, toFirestoreDoc(docData));
}
