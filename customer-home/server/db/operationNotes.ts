import { firestore } from "../_core/firestore.js";
import { toFirestoreDoc } from "./admin.shared.js";
import { kstDayStart } from "../../shared/kstRange.js";
import { attachNoteNames } from "./operationNoteNames.js";

export type OperationNotePriority = "urgent" | "important" | "normal";

export type OperationNote = {
  id: string;
  entityType: string;
  entityId: string;
  authorId: string;
  body: string;
  priority: OperationNotePriority;
  acknowledgedBy?: string | null;
  acknowledgedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
  editedBy?: string | null;
  deletedAt?: Date | null;
  deletedBy?: string | null;
  authorName?: string;
  acknowledgedByName?: string | null;
};

export type InsertOperationNote = {
  id?: string;
  entityType: string;
  entityId: string;
  authorId: string;
  body: string;
  priority?: OperationNotePriority;
  createdAt?: Date;
  updatedAt?: Date;
};

function toDate(val: any): Date {
  if (val instanceof Date) return val;
  if (typeof val?.toDate === "function") return val.toDate();
  const d = new Date(val);
  return isNaN(d.getTime()) ? new Date() : d;
}

export function normalizeOperationNote(data: any, id: string): OperationNote {
  let body = typeof data?.body === "string" ? data.body : "";
  let priority: OperationNotePriority = data?.priority;

  if (priority !== "urgent" && priority !== "important" && priority !== "normal") {
    const match = /^\[(URGENT|IMPORTANT|NORMAL)\]\s*/i.exec(body);
    if (match) {
      const p = match[1].toLowerCase();
      priority = (p === "urgent" || p === "important" || p === "normal") ? p : "normal";
      body = body.slice(match[0].length);
    } else {
      priority = "normal";
    }
  }

  return {
    id,
    entityType: data?.entityType ?? "",
    entityId: data?.entityId ?? "",
    authorId: data?.authorId ?? "",
    body,
    priority,
    acknowledgedBy: data?.acknowledgedBy ?? null,
    acknowledgedAt: data?.acknowledgedAt ? toDate(data.acknowledgedAt) : null,
    createdAt: toDate(data?.createdAt),
    updatedAt: toDate(data?.updatedAt ?? data?.createdAt),
    editedBy: data?.editedBy ?? null,
    deletedAt: data?.deletedAt ? toDate(data.deletedAt) : null,
    deletedBy: data?.deletedBy ?? null,
  };
}

export async function createOperationNote(input: InsertOperationNote): Promise<void> {
  const now = new Date();
  await firestore.collection("operationNotes").add(toFirestoreDoc({
    entityType: input.entityType,
    entityId: input.entityId,
    authorId: input.authorId,
    body: input.body,
    priority: input.priority ?? "normal",
    createdAt: input.createdAt ?? now,
    updatedAt: input.updatedAt ?? now,
  }));
}

export async function listOperationNotesByDay(params: {
  entityType: string;
  entityId: string;
  dateKst: string;
  pageSize?: number;
  cursor?: string;
}): Promise<{ items: OperationNote[]; nextCursor: string | null }> {
  const pageSize = params.pageSize ?? 10;
  const start = kstDayStart(params.dateKst);
  const end = new Date(start.getTime() + 24 * 3600000);

  let q = firestore
    .collection("operationNotes")
    .where("entityType", "==", params.entityType)
    .where("entityId", "==", params.entityId)
    .where("createdAt", ">=", start)
    .where("createdAt", "<", end)
    .orderBy("createdAt", "desc");

  if (params.cursor) {
    const cursorDoc = await firestore.collection("operationNotes").doc(params.cursor).get();
    if (cursorDoc.exists) {
      q = q.startAfter(cursorDoc);
    }
  }

  const snapshot = await q.limit(pageSize + 1).get();
  const rawDocs = snapshot.docs;
  const hasMore = rawDocs.length > pageSize;
  const currentDocs = hasMore ? rawDocs.slice(0, pageSize) : rawDocs;
  const nextCursor = hasMore && currentDocs.length > 0 ? currentDocs[currentDocs.length - 1].id : null;

  const rawItems = currentDocs
    .filter((doc) => !doc.data()?.deletedAt)
    .map((doc) => normalizeOperationNote(doc.data(), doc.id));

  const items = await attachNoteNames(rawItems);

  return { items, nextCursor };
}

export async function countOperationNotesUnacked(params: {
  entityType: string;
  entityId: string;
  dateKst: string;
}): Promise<number> {
  const start = kstDayStart(params.dateKst);
  const end = new Date(start.getTime() + 24 * 3600000);

  const snapshot = await firestore
    .collection("operationNotes")
    .where("entityType", "==", params.entityType)
    .where("entityId", "==", params.entityId)
    .where("createdAt", ">=", start)
    .where("createdAt", "<", end)
    .orderBy("createdAt", "desc")
    .limit(100)
    .get();

  return snapshot.docs.filter((doc) => {
    const data = doc.data();
    return !data.deletedAt && !data.acknowledgedBy;
  }).length;
}

export async function updateOperationNote(
  noteId: string,
  patch: { body: string; priority?: OperationNotePriority; editedBy: string }
): Promise<void> {
  const now = new Date();
  const updateData: Record<string, any> = {
    body: patch.body,
    editedBy: patch.editedBy,
    updatedAt: now,
  };
  if (patch.priority) updateData.priority = patch.priority;
  await firestore.collection("operationNotes").doc(noteId).set(toFirestoreDoc(updateData), { merge: true });
}

export async function deleteOperationNote(noteId: string, deletedBy: string): Promise<void> {
  const now = new Date();
  await firestore.collection("operationNotes").doc(noteId).set(toFirestoreDoc({
    deletedAt: now,
    deletedBy,
    updatedAt: now,
  }), { merge: true });
}
