import crypto from "crypto";
import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { resolvePartnerBranchId } from "./partnerPortal.js";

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

export interface PartnerReviewPublic {
  reviewStatus: "pending" | "approved" | "rejected";
  idVerified: boolean;
  bankAccountVerified: boolean;
  trainingCompleted: boolean;
  reviewedAt: Date | null;
}

export async function getPartnerReviewPublic(partnerId: string): Promise<PartnerReviewPublic> {
  const review = await getPartnerReview(partnerId);
  if (!review) {
    return {
      reviewStatus: "pending",
      idVerified: false,
      bankAccountVerified: false,
      trainingCompleted: false,
      reviewedAt: null,
    };
  }
  return {
    reviewStatus: review.reviewStatus,
    idVerified: review.idVerified,
    bankAccountVerified: review.bankAccountVerified,
    trainingCompleted: review.trainingCompleted,
    reviewedAt: review.reviewedAt ?? null,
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

  const noteHash = crypto.createHash("sha256").update(input.reviewNotes).digest("hex").slice(0, 12);
  const notifDocId = `review_${partnerId}_${input.reviewStatus}_${noteHash}`;
  const notifRef = firestore.collection("appNotifications").doc(notifDocId);
  const reviewRef = firestore.collection("partnerReviews").doc(partnerId);
  const now = new Date();
  // ponytail: 트랜잭션 밖 지점 해석 — 심사와 지점 이동이 동시에 일어나면 옛 지점에 기록될 수 있다(라우터 assertPartnerBranchAccess 도 같은 한계), 필요하면 tx.get 으로 귀속 문서 재조회
  const branchId = (await resolvePartnerBranchId(partnerId)) ?? null;

  await firestore.runTransaction(async (tx) => {
    const notifSnap = await tx.get(notifRef);
    tx.set(
      reviewRef,
      {
        ...input,
        reviewedAt: Timestamp.fromDate(now),
        updatedAt: Timestamp.fromDate(now),
      },
      { merge: true }
    );
    if (!notifSnap.exists) {
      tx.create(notifRef, {
        targetRole: "agent",
        type: "partner_review_result",
        title: input.reviewStatus === "approved" ? "세컨드잡 심사 의견: 승인 권고" : "세컨드잡 심사 의견: 보류·거절",
        body: input.reviewNotes,
        actionUrl: `/partner/p/${partnerId}`,
        isRead: false,
        createdAt: Timestamp.fromDate(now),
        branchId,
      });
    }
  });
}
