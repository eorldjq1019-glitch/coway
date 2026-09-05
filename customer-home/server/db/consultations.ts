import { firestore } from "../_core/firestore.js";
import { Timestamp } from "firebase-admin/firestore";

export async function getConsultationByConfirmationToken(token: string) {
  if (!token) return null;
  const snap = await firestore
    .collection("consultationRequests")
    .where("confirmationToken", "==", token)
    .limit(1)
    .get();
  if (!snap.empty) {
    const doc = snap.docs[0];
    return { id: doc.id, ...doc.data() };
  }
  return null;
}

export async function setConsultationConfirmed(id: string, confirmedAt: Date = new Date()) {
  await firestore.collection("consultationRequests").doc(id).update({
    status: "confirmed",
    leadStage: "confirmed",
    consentConfirmedAt: Timestamp.fromDate(confirmedAt),
    updatedAt: Timestamp.fromDate(confirmedAt),
  });
}
