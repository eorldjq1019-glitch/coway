import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { encryptLeadField, decryptLeadField } from "./leadCrypto.js";

export interface SatisfactionRecord {
  id: string;
  consultationId: string;
  rating: number; // 1~5
  comment?: string;
  customerName?: string;
  createdAt: Date;
}

export async function submitSatisfaction(params: {
  consultationId: string;
  rating: number;
  comment?: string;
  customerName?: string;
}): Promise<string> {
  const rating = Math.min(5, Math.max(1, Math.round(params.rating)));
  const now = new Date();
  const docRef = firestore.collection("satisfactionSurveys").doc(String(params.consultationId));

  await docRef.set(
    {
      consultationId: String(params.consultationId),
      rating,
      comment: params.comment?.trim() ? encryptLeadField(params.comment.trim()) : null,
      customerName: params.customerName ? encryptLeadField(params.customerName) : null,
      createdAt: Timestamp.fromDate(now),
      updatedAt: Timestamp.fromDate(now),
    },
    { merge: true }
  );

  // Also update consultation document with satisfaction survey info
  try {
    await firestore
      .collection("consultationRequests")
      .doc(String(params.consultationId))
      .set(
        {
          satisfaction: {
            surveyId: docRef.id,
            rating,
            comment: params.comment?.trim() ? encryptLeadField(params.comment.trim()) : null,
            submittedAt: Timestamp.fromDate(now),
          },
          updatedAt: Timestamp.fromDate(now),
        },
        { merge: true }
      );
  } catch {
    // ignore
  }

  return docRef.id;
}

export async function getSatisfactionByConsultation(
  consultationId: string
): Promise<SatisfactionRecord | null> {
  try {
    const directDoc = await firestore
      .collection("satisfactionSurveys")
      .doc(String(consultationId))
      .get();
    if (directDoc.exists) {
      const data = directDoc.data()!;
      const rawDate = data.createdAt;
      const createdAt = rawDate?.toDate ? rawDate.toDate() : rawDate ? new Date(rawDate) : new Date();
      return {
        id: directDoc.id,
        consultationId: data.consultationId,
        rating: Number(data.rating) || 5,
        comment: data.comment ? decryptLeadField(data.comment, false) : undefined,
        customerName: data.customerName ? decryptLeadField(data.customerName, false) : undefined,
        createdAt,
      };
    }

    const snap = await firestore
      .collection("satisfactionSurveys")
      .where("consultationId", "==", String(consultationId))
      .limit(1)
      .get();

    if (snap.empty) return null;
    const doc = snap.docs[0];
    const data = doc.data();
    const rawDate = data.createdAt;
    const createdAt = rawDate?.toDate ? rawDate.toDate() : rawDate ? new Date(rawDate) : new Date();

    return {
      id: doc.id,
      consultationId: data.consultationId,
      rating: Number(data.rating) || 5,
      comment: data.comment ? decryptLeadField(data.comment, false) : undefined,
      customerName: data.customerName ? decryptLeadField(data.customerName, false) : undefined,
      createdAt,
    };
  } catch {
    return null;
  }
}

export async function listSatisfactions(limit = 50): Promise<SatisfactionRecord[]> {
  try {
    const snap = await firestore
      .collection("satisfactionSurveys")
      .orderBy("createdAt", "desc")
      .limit(limit)
      .get();

    return snap.docs.map((doc) => {
      const data = doc.data();
      const rawDate = data.createdAt;
      const createdAt = rawDate?.toDate ? rawDate.toDate() : rawDate ? new Date(rawDate) : new Date();
      return {
        id: doc.id,
        consultationId: data.consultationId,
        rating: Number(data.rating) || 5,
        comment: data.comment ? decryptLeadField(data.comment, false) : undefined,
        customerName: data.customerName ? decryptLeadField(data.customerName, false) : undefined,
        createdAt,
      };
    });
  } catch {
    return [];
  }
}
