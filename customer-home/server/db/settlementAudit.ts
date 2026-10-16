import { firestore } from "../_core/firestore.js";
import { toFirestoreDoc } from "./admin.shared.js";
import type { InsertAuditLog } from "./auditLogs.js";

export async function auditOnce(id: string, input: InsertAuditLog): Promise<void> {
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
  try {
    await (docRef.create ?? docRef.set).call(docRef, toFirestoreDoc(docData));
  } catch (err: any) {
    if (
      err?.code === 6 ||
      err?.code === "ALREADY_EXISTS" ||
      String(err?.message || "").includes("ALREADY_EXISTS") ||
      String(err?.message || "").includes("already exists")
    ) {
      return;
    }
    throw err;
  }
}
