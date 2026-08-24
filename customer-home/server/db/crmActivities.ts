import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";

export type ActivityType = "call" | "visit" | "quote_sent" | "status_change" | "note";

export type CrmActivity = {
  id: string;
  consultationId: string;
  type: ActivityType;
  actorId: string;
  actorName: string;
  note: string;
  metadata?: Record<string, unknown> | null;
  createdAt: Date;
};

export type InsertCrmActivity = {
  consultationId: string;
  type: ActivityType;
  actorId: string;
  actorName?: string | null;
  note: string;
  metadata?: Record<string, unknown> | null;
  createdAt?: Date;
};

export function maskPhoneNumber(phone?: string | null): string {
  if (!phone) return "";
  const cleaned = phone.replace(/[^0-9]/g, "");
  if (cleaned.length === 11) {
    return `${cleaned.slice(0, 3)}-****-${cleaned.slice(7)}`;
  }
  if (cleaned.length === 10) {
    return `${cleaned.slice(0, 3)}-***-${cleaned.slice(6)}`;
  }
  return phone;
}

export async function addCrmActivity(input: InsertCrmActivity): Promise<string> {
  const now = input.createdAt ?? new Date();
  const docRef = await firestore
    .collection("consultations")
    .doc(input.consultationId)
    .collection("activities")
    .add({
      consultationId: input.consultationId,
      type: input.type,
      actorId: input.actorId,
      actorName: input.actorName ?? "상담원",
      note: input.note,
      metadata: input.metadata ?? null,
      createdAt: Timestamp.fromDate(now),
    });

  return docRef.id;
}

export async function listCrmActivities(consultationId: string): Promise<CrmActivity[]> {
  const snapshot = await firestore
    .collection("consultations")
    .doc(consultationId)
    .collection("activities")
    .orderBy("createdAt", "desc")
    .limit(50)
    .get();

  return snapshot.docs.map((doc) => {
    const data = doc.data();
    const createdAt = data.createdAt instanceof Timestamp
      ? data.createdAt.toDate()
      : (data.createdAt ? new Date(data.createdAt) : new Date());

    return {
      id: doc.id,
      consultationId,
      type: (data.type ?? "note") as ActivityType,
      actorId: data.actorId ?? "",
      actorName: data.actorName ?? "상담원",
      note: data.note ?? "",
      metadata: data.metadata ?? null,
      createdAt,
    };
  });
}
