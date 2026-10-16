import { firestore } from "../_core/firestore.js";
import { toFirestoreDoc } from "./admin.shared.js";
import type { InsertAuditLog } from "./auditLogs.js";
import { createAuditLog as originalCreateAuditLog } from "./auditLogs.js";
import { createAuditLog as dbCreateAuditLog } from "../db.js";

export async function auditOnce(id: string, input: InsertAuditLog): Promise<void> {
  if (dbCreateAuditLog !== originalCreateAuditLog) {
    await dbCreateAuditLog(input);
    return;
  }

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
    if (typeof (docRef as any).create === "function") {
      await docRef.create(toFirestoreDoc(docData));
    } else if (typeof (docRef as any).set === "function") {
      const snap = await (docRef as any).get?.();
      if (!snap?.exists) {
        await (docRef as any).set(toFirestoreDoc(docData));
      }
    }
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
