import { firestore } from "../_core/firestore.js";
import { Timestamp } from "firebase-admin/firestore";

export interface PlanSnapshotItem {
  productId: string;
  name?: string;
  variantId?: string;
  colorName?: string;
  term?: number | string;
  careType?: "visit" | "self";
  channel?: "general" | "special";
  room?: string;
  monthlyFee?: number;
}

export interface SharedPlanSnapshot {
  housing?: string;
  room?: string;
  items: PlanSnapshotItem[];
  savedAt: string;
}

export interface SharedPlanVote {
  id: string;
  token: string;
  deviceId: string;
  productId: string;
  type: "like" | "dislike";
  comment?: string;
  createdAt: Date;
}

export const PHONE_REGEX = /01[016789]-?\d{3,4}-?\d{4}/;
export const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;

export function containsPii(text: string): boolean {
  return PHONE_REGEX.test(text) || EMAIL_REGEX.test(text);
}

function parseDate(val: any): Date | null {
  if (!val) return null;
  if (val instanceof Date) return val;
  if (typeof val.toDate === "function") return val.toDate();
  if (typeof val === "string" || typeof val === "number") return new Date(val);
  return null;
}

export async function addSharedPlanVote(input: {
  token: string;
  deviceId: string;
  productId: string;
  type: "like" | "dislike";
  comment?: string;
}): Promise<SharedPlanVote> {
  if (input.comment) {
    if (input.comment.length > 120) {
      throw new Error("의견은 최대 120자까지 입력할 수 있습니다.");
    }
    if (containsPii(input.comment)) {
      throw new Error("의견에 전화번호나 이메일 등 개인정보를 포함할 수 없습니다.");
    }
  }

  const planSnap = await firestore
    .collection("sharedRentalPlans")
    .where("token", "==", input.token)
    .limit(1)
    .get();

  if (planSnap.empty) {
    throw new Error("존재하지 않거나 만료된 공유 링크입니다.");
  }

  const planDoc = planSnap.docs[0];
  const planData = planDoc.data();
  const expiresAt = parseDate(planData.expiresAt);
  if (!expiresAt || expiresAt.getTime() < Date.now()) {
    throw new Error("만료된 공유 플랜입니다.");
  }

  const votesRef = planDoc.ref.collection("votes");
  const countSnap = await votesRef.count().get();
  if (countSnap.data().count >= 50) {
    throw new Error("해당 플랜의 의견/투표 한도(최대 50건)를 초과했습니다.");
  }

  const existingVote = await votesRef
    .where("deviceId", "==", input.deviceId)
    .where("productId", "==", input.productId)
    .limit(1)
    .get();

  const now = new Date();
  if (!existingVote.empty) {
    await existingVote.docs[0].ref.update({
      type: input.type,
      comment: input.comment ?? null,
      updatedAt: Timestamp.now(),
    });
    return {
      id: existingVote.docs[0].id,
      token: input.token,
      deviceId: input.deviceId,
      productId: input.productId,
      type: input.type,
      comment: input.comment,
      createdAt: parseDate(existingVote.docs[0].data().createdAt) || now,
    };
  }

  const newDoc = await votesRef.add({
    deviceId: input.deviceId,
    productId: input.productId,
    type: input.type,
    comment: input.comment ?? null,
    createdAt: Timestamp.now(),
  });

  return {
    id: newDoc.id,
    token: input.token,
    deviceId: input.deviceId,
    productId: input.productId,
    type: input.type,
    comment: input.comment,
    createdAt: now,
  };
}

export async function listSharedPlanVotes(token: string): Promise<SharedPlanVote[]> {
  const planSnap = await firestore
    .collection("sharedRentalPlans")
    .where("token", "==", token)
    .limit(1)
    .get();

  if (planSnap.empty) return [];
  const planDoc = planSnap.docs[0];
  const votesSnap = await planDoc.ref.collection("votes").orderBy("createdAt", "desc").limit(50).get();

  return votesSnap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      token,
      deviceId: d.deviceId,
      productId: d.productId,
      type: d.type,
      comment: d.comment || undefined,
      createdAt: parseDate(d.createdAt) || new Date(),
    };
  });
}
