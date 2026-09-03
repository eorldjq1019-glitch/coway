import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";

export interface EstimateRecord {
  id: string;
  consultationId: string;
  planJson: Record<string, unknown>;
  monthlyTotal: number;
  pdfUrl?: string;
  notes?: string;
  createdBy: string;
  createdAt: Date;
}

export async function saveEstimate(params: {
  consultationId: string;
  planJson: Record<string, unknown>;
  monthlyTotal: number;
  pdfUrl?: string;
  notes?: string;
  createdBy: string;
}): Promise<string> {
  const now = new Date();
  const ref = await firestore
    .collection("consultationRequests")
    .doc(String(params.consultationId))
    .collection("estimates")
    .add({
      consultationId: String(params.consultationId),
      planJson: params.planJson,
      monthlyTotal: params.monthlyTotal,
      pdfUrl: params.pdfUrl || null,
      notes: params.notes || null,
      createdBy: params.createdBy,
      createdAt: Timestamp.fromDate(now),
    });

  // Also update consultation's main planJson & updatedAt
  try {
    await firestore
      .collection("consultationRequests")
      .doc(String(params.consultationId))
      .set(
        {
          planJson: params.planJson,
          latestEstimateId: ref.id,
          updatedAt: Timestamp.fromDate(now),
        },
        { merge: true }
      );
  } catch {
    // ignore
  }

  return ref.id;
}

export async function getLatestEstimate(consultationId: string): Promise<EstimateRecord | null> {
  try {
    const snap = await firestore
      .collection("consultationRequests")
      .doc(String(consultationId))
      .collection("estimates")
      .orderBy("createdAt", "desc")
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
      planJson: data.planJson || {},
      monthlyTotal: Number(data.monthlyTotal) || 0,
      pdfUrl: data.pdfUrl || undefined,
      notes: data.notes || undefined,
      createdBy: data.createdBy || "agent",
      createdAt,
    };
  } catch {
    return null;
  }
}

export async function listEstimates(consultationId: string): Promise<EstimateRecord[]> {
  try {
    const snap = await firestore
      .collection("consultationRequests")
      .doc(String(consultationId))
      .collection("estimates")
      .orderBy("createdAt", "desc")
      .limit(20)
      .get();

    return snap.docs.map((doc) => {
      const data = doc.data();
      const rawDate = data.createdAt;
      const createdAt = rawDate?.toDate ? rawDate.toDate() : rawDate ? new Date(rawDate) : new Date();
      return {
        id: doc.id,
        consultationId: data.consultationId,
        planJson: data.planJson || {},
        monthlyTotal: Number(data.monthlyTotal) || 0,
        pdfUrl: data.pdfUrl || undefined,
        notes: data.notes || undefined,
        createdBy: data.createdBy || "agent",
        createdAt,
      };
    });
  } catch {
    return [];
  }
}
