import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { fromFirestoreDoc, toFirestoreDoc } from "./core.js";
import { REFERRAL_CODES, CONSULTATIONS, CONSULTATION_EVENTS, REFERRAL_USAGES } from "../../shared/collections.js";

export type ReferralCode = {
  id: string;
  code: string;
  label: string;
  ownerName?: string | null;
  ownerConsultationId?: string | null;
  enabled: boolean;
  createdAt: Date;
};

export type ReferralUsage = {
  id: string;
  referralCode: string;
  consultationId: string;
  customerName: string;
  monthlyTotal: number;
  productIds: string[];
  createdAt: Date;
};

const CODE_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export async function generateUniqueReferralCode(maxRetries = 5): Promise<string> {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    let randomPart = "";
    for (let i = 0; i < 6; i++) {
      randomPart += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length));
    }
    const candidate = `CW${randomPart}`;
    const snap = await firestore.collection(REFERRAL_CODES).where("code", "==", candidate).limit(1).get();
    if (snap.empty) {
      return candidate;
    }
  }
  throw new Error("추천인 코드 생성에 실패했습니다. 다시 시도해 주세요.");
}

export async function approveConsultationAsPartner(consultationId: string): Promise<{ code: string }> {
  const consultSnap = await firestore.collection(CONSULTATIONS).doc(consultationId).get();
  if (!consultSnap.exists) {
    throw new Error("존재하지 않는 상담 신청입니다.");
  }
  const consultData = consultSnap.data() ?? {};

  if (consultData.partnerApprovalStatus === "approved" && consultData.issuedReferralCode) {
    return { code: String(consultData.issuedReferralCode) };
  }

  const code = await generateUniqueReferralCode(5);
  const now = new Date();
  const ownerName = typeof consultData.name === "string" ? consultData.name : "";

  await firestore.collection(REFERRAL_CODES).add(
    toFirestoreDoc({
      code,
      label: ownerName || "공식대리점",
      ownerName: ownerName || null,
      ownerConsultationId: consultationId,
      enabled: true,
      createdAt: now,
    })
  );

  await firestore.collection(CONSULTATIONS).doc(consultationId).update({
    partnerApprovalStatus: "approved",
    issuedReferralCode: code,
    updatedAt: Timestamp.fromDate(now),
  });

  await firestore.collection(CONSULTATION_EVENTS).add(
    toFirestoreDoc({
      consultationId,
      eventType: "partner_approved",
      detail: `공식대리점 승인 완료 (추천인 코드: ${code})`,
      createdAt: now,
    })
  );

  return { code };
}

export async function rejectConsultationAsPartner(consultationId: string): Promise<void> {
  const consultSnap = await firestore.collection(CONSULTATIONS).doc(consultationId).get();
  if (!consultSnap.exists) {
    throw new Error("존재하지 않는 상담 신청입니다.");
  }
  const now = new Date();
  await firestore.collection(CONSULTATIONS).doc(consultationId).update({
    partnerApprovalStatus: "rejected",
    updatedAt: Timestamp.fromDate(now),
  });

  await firestore.collection(CONSULTATION_EVENTS).add(
    toFirestoreDoc({
      consultationId,
      eventType: "partner_rejected",
      detail: "공식대리점 승인이 거절되었습니다.",
      createdAt: now,
    })
  );
}

export async function listReferralUsages(referralCode?: string): Promise<ReferralUsage[]> {
  try {
    let query: FirebaseFirestore.Query = firestore.collection(REFERRAL_USAGES);
    if (referralCode) {
      query = query.where("referralCode", "==", referralCode);
    }
    const snap = await query.get();
    if (snap.empty) return [];
    const items = snap.docs.map((doc) => fromFirestoreDoc<ReferralUsage>(doc));
    return items.sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return timeB - timeA;
    });
  } catch {
    return [];
  }
}

export async function listReferralCodes(): Promise<ReferralCode[]> {
  const snap = await firestore.collection(REFERRAL_CODES).orderBy("createdAt", "desc").get();
  return snap.docs.map((doc) => fromFirestoreDoc<ReferralCode>(doc));
}

export async function createReferralCode(input: {
  code: string;
  label: string;
  ownerName?: string;
  ownerConsultationId?: string;
}): Promise<void> {
  await firestore.collection(REFERRAL_CODES).add(
    toFirestoreDoc({
      code: input.code,
      label: input.label,
      ownerName: input.ownerName ?? null,
      ownerConsultationId: input.ownerConsultationId ?? null,
      enabled: true,
      createdAt: new Date(),
    })
  );
}

export async function setReferralCodeEnabled(id: string | number, enabled: boolean): Promise<void> {
  await firestore.collection(REFERRAL_CODES).doc(String(id)).update({ enabled });
}
