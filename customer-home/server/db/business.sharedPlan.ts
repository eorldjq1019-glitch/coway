import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { toDate } from "./business.shared.js";

export type SharedPlanInput = {
  token: string;
  productIds: string[];
  term: string;
  budget: string;
  monthlyTotal: number;
  brandMessage: string;
  expiresAt: Date;
};

export type SharedRentalPlan = {
  id: string;
  token: string;
  productIds: string[];
  term: string;
  budget: string;
  monthlyTotal: number;
  brandMessage: string;
  expiresAt: Date;
  createdAt: Date;
};

export function isSharePlanExpired(expiresAt: Date, now = new Date()) {
  return expiresAt.getTime() <= now.getTime();
}

export async function createSharedRentalPlan(input: SharedPlanInput) {
  const existing = await firestore.collection("sharedRentalPlans").where("token", "==", input.token).limit(1).get();
  if (!existing.empty) throw new Error(`이미 존재하는 공유 토큰입니다: ${input.token}`);
  await firestore.collection("sharedRentalPlans").add({
    ...input,
    expiresAt: Timestamp.fromDate(input.expiresAt),
    createdAt: Timestamp.now(),
  });
  return input;
}

export async function getActiveSharedRentalPlan(token: string): Promise<SharedRentalPlan | null> {
  const snap = await firestore.collection("sharedRentalPlans").where("token", "==", token).limit(1).get();
  if (snap.empty) return null;
  const doc = snap.docs[0];
  const d = doc?.data() ?? {};
  const expiresAt = toDate(d.expiresAt);
  if (!expiresAt || isSharePlanExpired(expiresAt)) return null;
  return {
    id: doc?.id ?? "",
    token: (d.token as string) ?? "",
    productIds: (d.productIds as string[]) ?? [],
    term: (d.term as string) ?? "",
    budget: (d.budget as string) ?? "",
    monthlyTotal: (d.monthlyTotal as number) ?? 0,
    brandMessage: (d.brandMessage as string) ?? "",
    expiresAt,
    createdAt: toDate(d.createdAt) ?? new Date(),
  };
}
