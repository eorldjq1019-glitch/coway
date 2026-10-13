import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS, consultationDoc } from "./collections.js";

export async function markFirstContact(consultationId: string, at: Date = new Date()): Promise<boolean> {
  const ref = consultationDoc(consultationId);
  return firestore.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return false;
    const data = snap.data();
    if (data?.firstContactAt != null) return false;
    tx.update(ref, { firstContactAt: Timestamp.fromDate(at) });
    return true;
  });
}
