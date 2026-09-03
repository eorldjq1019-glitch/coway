import { Timestamp, FieldValue } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { consultationDoc } from "./collections.js";

export interface StatusHistoryEntry {
  fromStage: string;
  toStage: string;
  actorId: string;
  changedAt: Date;
  note?: string;
}

export async function appendStatusHistory(
  leadId: string,
  fromStage: string,
  toStage: string,
  actorId: string,
  note?: string
): Promise<void> {
  const entry = {
    fromStage: fromStage || "new",
    toStage,
    actorId,
    changedAt: Timestamp.fromDate(new Date()),
    note: note || null,
  };

  try {
    const docRef = consultationDoc(leadId);
    await docRef.set(
      {
        statusHistory: FieldValue.arrayUnion(entry),
        updatedAt: Timestamp.fromDate(new Date()),
      },
      { merge: true }
    );
  } catch (e) {
    // subcollection fallback if document field limit is concern
    try {
      await firestore
        .collection("consultationRequests")
        .doc(leadId)
        .collection("statusHistory")
        .add(entry);
    } catch {
      // ignore
    }
  }
}

export async function getStatusHistory(leadId: string): Promise<StatusHistoryEntry[]> {
  try {
    const snap = await consultationDoc(leadId).get();
    if (!snap.exists) return [];
    const data = snap.data() || {};
    const rawList = Array.isArray(data.statusHistory) ? data.statusHistory : [];

    return rawList.map((item: any) => {
      const rawDate = item.changedAt;
      const changedAt = rawDate?.toDate ? rawDate.toDate() : rawDate ? new Date(rawDate) : new Date();
      return {
        fromStage: item.fromStage || "new",
        toStage: item.toStage || "consulting",
        actorId: item.actorId || "unknown",
        changedAt,
        note: item.note || undefined,
      };
    });
  } catch {
    return [];
  }
}
