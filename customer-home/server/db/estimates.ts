import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { TRPCError } from "@trpc/server";
import { requestHash } from "./requestHash.js";

export interface EstimateRecord {
  id: string;
  consultationId: string;
  planJson: Record<string, unknown>;
  monthlyTotal: number;
  pdfUrl?: string;
  notes?: string;
  createdBy: string;
  createdAt: Date;
  requestHash?: string;
}

export async function saveEstimate(params: {
  consultationId: string;
  planJson: Record<string, unknown>;
  monthlyTotal: number;
  pdfUrl?: string;
  notes?: string;
  createdBy: string;
  requestId?: string;
}): Promise<string> {
  const requestId = params.requestId;
  const planJson = Object.fromEntries(
    Object.entries(params.planJson || {}).filter(([, v]) => v !== undefined)
  );

  if (requestId) {
    const { updatedAt: _discard, ...planWithoutUpdatedAt } = planJson;
    const currentHash = requestHash({
      planJson: planWithoutUpdatedAt,
      monthlyTotal: params.monthlyTotal,
      pdfUrl: params.pdfUrl,
      notes: params.notes,
    });

    const estRef = firestore
      .collection("consultationRequests")
      .doc(String(params.consultationId))
      .collection("estimates")
      .doc(requestId);

    const consultRef = firestore
      .collection("consultationRequests")
      .doc(String(params.consultationId));

    return await firestore.runTransaction(async (tx) => {
      const snap = await tx.get(estRef);
      if (snap.exists) {
        const data = snap.data();
        if (data?.requestHash === currentHash) {
          return requestId;
        }
        throw new TRPCError({
          code: "CONFLICT",
          message: "CONFLICT: requestId 재시도의 견적 내용이 기존 견적과 일치하지 않습니다.",
        });
      }

      const now = new Date();
      tx.create(estRef, {
        consultationId: String(params.consultationId),
        planJson,
        monthlyTotal: params.monthlyTotal,
        pdfUrl: params.pdfUrl || null,
        notes: params.notes || null,
        createdBy: params.createdBy,
        createdAt: Timestamp.fromDate(now),
        requestHash: currentHash,
      });

      tx.set(
        consultRef,
        {
          planJson,
          latestEstimateId: requestId,
          updatedAt: Timestamp.fromDate(now),
        },
        { merge: true }
      );

      return requestId;
    });
  }

  const now = new Date();
  const ref = await firestore
    .collection("consultationRequests")
    .doc(String(params.consultationId))
    .collection("estimates")
    .add({
      consultationId: String(params.consultationId),
      planJson,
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
          planJson,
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
