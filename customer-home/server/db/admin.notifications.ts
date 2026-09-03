import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { toFirestoreDoc, fromFirestoreDoc } from "./admin.shared.js";

export type OperatorNotification = {
  id: string;
  recipientId: string;
  type: string;
  title: string;
  message: string;
  entityType?: string | null;
  entityId?: string | null;
  readAt?: Date | null;
  createdAt: Date;
};

export type InsertOperatorNotification = Omit<OperatorNotification, "id" | "createdAt"> & {
  id?: string;
  createdAt?: Date;
};

export type OperationNote = {
  id: string;
  entityType: string;
  entityId: string;
  authorId: string;
  body: string;
  acknowledgedBy?: string | null;
  acknowledgedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type InsertOperationNote = Omit<OperationNote, "id" | "createdAt" | "updatedAt"> & {
  id?: string;
  createdAt?: Date;
  updatedAt?: Date;
};

export async function createOperatorNotification(input: InsertOperatorNotification): Promise<void> {
  await firestore.collection("operatorNotifications").add(toFirestoreDoc({
    recipientId: input.recipientId,
    type: input.type,
    title: input.title,
    message: input.message,
    entityType: input.entityType ?? null,
    entityId: input.entityId ?? null,
    readAt: input.readAt ?? null,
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
    entityType: input.entityType,
    entityId: input.entityId,
    authorId: input.authorId,
    body: input.body,
    createdAt: input.createdAt ?? now,
    updatedAt: input.updatedAt ?? now,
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
