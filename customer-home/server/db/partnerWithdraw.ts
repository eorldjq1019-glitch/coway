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
