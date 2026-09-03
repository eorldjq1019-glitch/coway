import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";

export interface SavedFilter {
  id: string;
  userId: string;
  name: string;
  criteria: Record<string, unknown>;
  createdAt: Date;
}

export async function saveUserFilter(params: {
  userId: string;
  name: string;
  criteria: Record<string, unknown>;
}): Promise<string> {
  const now = new Date();
  const ref = await firestore
    .collection("users")
    .doc(params.userId)
    .collection("savedFilters")
    .add({
      userId: params.userId,
      name: params.name.trim(),
      criteria: params.criteria,
      createdAt: Timestamp.fromDate(now),
    });
  return ref.id;
}

export async function listUserFilters(userId: string): Promise<SavedFilter[]> {
  try {
    const snap = await firestore
      .collection("users")
      .doc(userId)
      .collection("savedFilters")
      .orderBy("createdAt", "desc")
      .limit(30)
      .get();

    return snap.docs.map((doc) => {
      const data = doc.data();
      const rawDate = data.createdAt;
      const createdAt = rawDate?.toDate ? rawDate.toDate() : rawDate ? new Date(rawDate) : new Date();
      return {
        id: doc.id,
        userId: data.userId || userId,
        name: data.name || "저장된 필터",
        criteria: data.criteria || {},
        createdAt,
      };
    });
  } catch {
    return [];
  }
}

export async function deleteUserFilter(userId: string, filterId: string): Promise<void> {
  await firestore
    .collection("users")
    .doc(userId)
    .collection("savedFilters")
    .doc(filterId)
    .delete();
}
