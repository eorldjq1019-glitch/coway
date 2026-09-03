import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";

export interface PartnerReviewData {
  partnerId: string;
  idVerified: boolean;
  bankAccountVerified: boolean;
  trainingCompleted: boolean;
  reviewStatus: "pending" | "approved" | "rejected";
  reviewNotes?: string;
  reviewerId?: string;
  reviewedAt?: Date;
  docUrls?: {
    idCardUrl?: string;
    bankBookUrl?: string;
  };
}

export async function getPartnerReview(partnerId: string): Promise<PartnerReviewData | null> {
  const doc = await firestore.collection("partnerReviews").doc(partnerId).get();
  if (!doc.exists) return null;
  const d = doc.data();
  return {
    partnerId,
    idVerified: Boolean(d?.idVerified),
    bankAccountVerified: Boolean(d?.bankAccountVerified),
    trainingCompleted: Boolean(d?.trainingCompleted),
    reviewStatus: d?.reviewStatus || "pending",
    reviewNotes: d?.reviewNotes,
    reviewerId: d?.reviewerId,
    reviewedAt: d?.reviewedAt?.toDate ? d.reviewedAt.toDate() : undefined,
    docUrls: d?.docUrls,
  };
}

export async function submitPartnerReview(
  partnerId: string,
  input: {
    idVerified: boolean;
    bankAccountVerified: boolean;
    trainingCompleted: boolean;
    reviewStatus: "approved" | "rejected";
    reviewNotes: string;
    reviewerId: string;
  }
): Promise<void> {
  if (!input.reviewNotes || !input.reviewNotes.trim()) {
    throw new Error("심사 승인 또는 거절 시 사유(사유 메모)는 필수 입력 사항입니다.");
  }

  const now = new Date();
  await firestore
    .collection("partnerReviews")
    .doc(partnerId)
    .set(
      {
        ...input,
        reviewedAt: Timestamp.fromDate(now),
        updatedAt: Timestamp.fromDate(now),
      },
      { merge: true }
    );

  // 파트너 인박스 알림 발송
  await firestore.collection("appNotifications").add({
    targetRole: "agent",
    type: "partner_review_result",
    title: input.reviewStatus === "approved" ? "파트너스 승인 완료" : "파트너스 심사 보류/거절",
    body: input.reviewNotes,
    actionUrl: `/partner/p/${partnerId}`,
    isRead: false,
    createdAt: Timestamp.fromDate(now),
  });
}
