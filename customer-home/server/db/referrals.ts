import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { encryptLeadField } from "./leadCrypto.js";
import { isReferralLockedByContract } from "./partnerContractGate.js";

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
): Promise<{ valid: boolean; code?: string; ownerName?: string; branchId?: string | null }> {
  const trimmed = code.trim();
  if (!trimmed) return { valid: false };
  const candidates = [trimmed];
  const upper = trimmed.toUpperCase();
  if (upper !== trimmed) {
    candidates.push(upper);
  }

  for (const c of candidates) {
    // 1. Query by code field
    const snap = await firestore
      .collection("referralCodes")
      .where("code", "==", c)
      .where("enabled", "==", true)
      .limit(1)
      .get();

    if (!snap.empty) {
      const doc = snap.docs[0];
      const data = doc.data();
      if (await isReferralLockedByContract(data)) return { valid: false };
      const officialCode = (data?.code || doc.id) as string;
      const ownerName = (data?.ownerName ?? data?.partnerName ?? data?.name) as string | undefined;
      return {
        valid: true,
        code: officialCode,
        ...(ownerName ? { ownerName } : {}),
        branchId: (data?.branchId ?? null) as string | null,
      };
    }

    // 2. Check by doc ID
    const docSnap = await firestore.collection("referralCodes").doc(c).get();
    if (docSnap.exists) {
      const data = docSnap.data();
      if (data?.enabled === true) {
        if (await isReferralLockedByContract(data)) return { valid: false };
        const officialCode = (data?.code || docSnap.id) as string;
        const ownerName = (data?.ownerName ?? data?.partnerName ?? data?.name) as string | undefined;
        return {
          valid: true,
          code: officialCode,
          ...(ownerName ? { ownerName } : {}),
          branchId: (data?.branchId ?? null) as string | null,
        };
      }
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
