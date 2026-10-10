import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { encryptLeadField } from "./leadCrypto.js";

export type ReferralUsage = {
  id: string;
  referralCode: string;
  consultationId: string;
  customerName: string;
  monthlyTotal: number;
  productIds: string[];
  createdAt: Date;
};

export type InsertReferralUsage = {
  referralCode: string;
  consultationId: string;
  customerName: string;
  monthlyTotal: number;
  productIds: string[];
  createdAt?: Date;
};

export async function validateReferralCode(
  code: string
): Promise<{ valid: boolean; ownerName?: string }> {
  const trimmed = code.trim();
  if (!trimmed) {
    return { valid: false };
  }

  // 1. Query by code field
  const snap = await firestore
    .collection("referralCodes")
    .where("code", "==", trimmed)
    .where("enabled", "==", true)
    .limit(1)
    .get();

  if (!snap.empty) {
    const data = snap.docs[0].data();
    const ownerName = (data?.ownerName ?? data?.partnerName ?? data?.name) as string | undefined;
    return { valid: true, ...(ownerName ? { ownerName } : {}) };
  }

  // 2. Check by doc ID
  const docSnap = await firestore.collection("referralCodes").doc(trimmed).get();
  if (docSnap.exists) {
    const data = docSnap.data();
    if (data?.enabled === true) {
      const ownerName = (data?.ownerName ?? data?.partnerName ?? data?.name) as string | undefined;
      return { valid: true, ...(ownerName ? { ownerName } : {}) };
    }
  }

  return { valid: false };
}

export async function recordReferralUsage(
  input: InsertReferralUsage
): Promise<string> {
  const docRef = await firestore.collection("referralUsages").add({
    referralCode: input.referralCode,
    consultationId: String(input.consultationId),
    customerName: input.customerName ? encryptLeadField(input.customerName) : input.customerName,
    monthlyTotal: input.monthlyTotal,
    productIds: input.productIds,
    createdAt: Timestamp.fromDate(input.createdAt ?? new Date()),
  });
  return docRef.id;
}
