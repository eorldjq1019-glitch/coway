import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { consultationDoc } from "./collections.js";

export interface WithdrawPartnerParams {
  code: string;
  reason: string;
  openId: string;
}

export interface WithdrawPartnerTxResult {
  alreadyWithdrawn?: boolean;
  withdrawn?: boolean;
  ownerConsultationId?: string | null;
}

const UNSETTLED_REWARD_STATUSES = ["requested", "review", "approved", "confirmed"];

export async function withdrawPartnerInTx(
  params: WithdrawPartnerParams
): Promise<WithdrawPartnerTxResult> {
  const codeRef = firestore.collection("referralCodes").doc(params.code);

  return await firestore.runTransaction(async (tx) => {
    const codeSnap = await tx.get(codeRef);
    if (!codeSnap.exists) {
      throw new TRPCError({ code: "NOT_FOUND", message: "없는 추천 코드예요" });
    }

    const codeData = codeSnap.data() || {};
    if (codeData.withdrawnAt) {
      return { alreadyWithdrawn: true };
    }

    const unsettledQuery = firestore
      .collection("consultationRequests")
      .where("referralCode", "==", params.code)
      .where("rewardStatus", "in", UNSETTLED_REWARD_STATUSES)
      .limit(1);
    const unsettledSnap = await tx.get(unsettledQuery);
    if (!unsettledSnap.empty) {
      throw new TRPCError({
        code: "PRECONDITION_FAILED",
        message:
          "정산이 끝나지 않은 보상이 있어 탈퇴를 보류합니다. 정산·지급을 마친 뒤 다시 시도하세요.",
      });
    }

    const ownerConsultationId = codeData.ownerConsultationId
      ? String(codeData.ownerConsultationId)
      : null;

    let consultRef: FirebaseFirestore.DocumentReference | null = null;
    let consultExists = false;

    if (ownerConsultationId) {
      consultRef = consultationDoc(ownerConsultationId);
      const consultSnap = await tx.get(consultRef);
      consultExists = consultSnap.exists;
    }

    const now = new Date();
    tx.update(codeRef, {
      enabled: false,
      withdrawnAt: now,
      withdrawnBy: params.openId,
      withdrawReason: params.reason,
    });

    if (consultRef && consultExists) {
      tx.update(consultRef, {
        partnerApprovalStatus: "withdrawn",
        withdrawnAt: now,
      });
    }

    return {
      withdrawn: true,
      ownerConsultationId,
    };
  });
}
