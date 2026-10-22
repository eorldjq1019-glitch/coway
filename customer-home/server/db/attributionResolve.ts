import { Timestamp, FieldValue } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";

function sanitizeUndefined<T>(val: T): T {
  if (val === undefined) return null as any;
  if (val === null || typeof val !== "object") return val;
  if (val instanceof Date || (val as any)._seconds !== undefined) return val;
  if (Array.isArray(val)) return val.map(sanitizeUndefined) as any;
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(val)) {
    out[k] = v === undefined ? null : sanitizeUndefined(v);
  }
  return out as any;
}

export async function resolveAttributionDispute(
  disputeId: string,
  resolvedCode: string,
  resolvedBy: string
): Promise<void> {
  return firestore.runTransaction(async (tx) => {
    const disputeRef = firestore.collection("attributionDisputes").doc(String(disputeId));
    const disputeSnap = await tx.get(disputeRef);
    if (!disputeSnap.exists) {
      throw new TRPCError({ code: "NOT_FOUND", message: "분쟁 문서를 찾을 수 없습니다" });
    }
    const disputeData = disputeSnap.data() || {};
    if (disputeData.status !== "open") {
      throw new TRPCError({ code: "BAD_REQUEST", message: "열려 있는 분쟁만 해결할 수 있습니다" });
    }
    if (resolvedCode !== disputeData.firstCode && resolvedCode !== disputeData.lastCode) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "해결 코드는 firstCode 또는 lastCode 중 하나여야 합니다" });
    }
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
      beforeJson: sanitizeUndefined({
        disputeStatus: disputeData.status ?? null,
        referralCode: cData.referralCode ?? null,
        rewardStatus: cData.rewardStatus ?? null,
      }),
      afterJson: sanitizeUndefined({
        disputeStatus: "resolved",
        resolvedCode: resolvedCode ?? null,
        rewardStatus: finalRewardStatus ?? null,
      }),
      createdAt: nowTs,
    });
  });
}
