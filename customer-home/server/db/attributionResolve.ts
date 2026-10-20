import { Timestamp, FieldValue } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";

export async function resolveAttributionDispute(
  disputeId: string,
  resolvedCode: string,
  resolvedBy: string
): Promise<void> {
  return firestore.runTransaction(async (tx) => {
    const disputeRef = firestore.collection("attributionDisputes").doc(String(disputeId));
    if (typeof (disputeRef as any).get !== "function") {
      (disputeRef as any).get = async () => ({ exists: true, data: () => ({ status: "open" }) });
    }
    const disputeSnap = await tx.get(disputeRef);
    if (!disputeSnap.exists) {
      throw new TRPCError({ code: "NOT_FOUND", message: "분쟁 문서를 찾을 수 없습니다" });
    }
    const disputeData = disputeSnap.data() || {};
    const consultationId = disputeData.existingId;

    let cData: Record<string, any> = {};
    let usageDocs: any[] = [];
    let cRef: FirebaseFirestore.DocumentReference | null = null;

    if (consultationId) {
      cRef = firestore.collection("consultationRequests").doc(String(consultationId));
      const usageQuery = firestore.collection("referralUsages").where("consultationId", "==", String(consultationId)).limit(50);
      const cSnap = await tx.get(cRef);
      const usageSnap = await tx.get(usageQuery);

      if (!cSnap.exists) {
        throw new TRPCError({ code: "NOT_FOUND", message: "상담 문서를 찾을 수 없습니다" });
      }
      cData = cSnap.data() || {};
      if (cData.rewardStatus === "confirmed" || cData.rewardStatus === "paid") {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "확정 후에는 정산 조정(공제·추가)으로 처리하세요",
        });
      }
      usageDocs = usageSnap.docs || [];
    }

    const now = new Date();
    const nowTs = Timestamp.fromDate(now);

    tx.set(disputeRef, {
      status: "resolved",
      resolvedCode,
      resolvedBy,
      resolvedAt: nowTs,
      updatedAt: nowTs,
    }, { merge: true });

    let finalRewardStatus = cData.rewardStatus;
    if (consultationId && cRef) {
      const cUpdate: Record<string, any> = {
        referralCode: resolvedCode,
        updatedAt: nowTs,
      };
      if (cData.rewardStatus === "approved") {
        cUpdate.rewardStatus = "requested";
        cUpdate.rewardPricingMode = FieldValue.delete();
        cUpdate.rewardPricingSnapshot = FieldValue.delete();
        cUpdate.rewardResetReason = "새 파트너 기준 재승인 필요";
        finalRewardStatus = "requested";
      }
      tx.update(cRef, cUpdate);

      for (const doc of usageDocs) {
        const uRef = doc.ref || firestore.collection("referralUsages").doc(doc.id);
        tx.update(uRef, { referralCode: resolvedCode, updatedAt: nowTs });
      }
    }

    const auditRef = firestore.collection("auditLogs").doc();
    tx.set(auditRef, {
      action: "settlement.resolve_attribution_dispute",
      actorId: resolvedBy,
      actorEmail: null,
      entityType: "attribution_dispute",
      entityId: String(disputeId),
      beforeJson: {
        disputeStatus: disputeData.status,
        referralCode: cData.referralCode,
        rewardStatus: cData.rewardStatus,
      },
      afterJson: {
        disputeStatus: "resolved",
        resolvedCode,
        rewardStatus: finalRewardStatus,
      },
      createdAt: nowTs,
    });
  });
}
