import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";

export async function listAdjustments(
  status: "candidate" | "approved" | "applied" | "waived"
): Promise<any[]> {
  const snap = await firestore.collection("rewardAdjustments").where("status", "==", status).limit(301).get();
  const docs = snap.docs || [];
  const isTruncated = docs.length > 300;
  const targetDocs = isTruncated ? docs.slice(0, 300) : docs;
  const items = targetDocs.map((doc: any) => {
    const d = doc.data() || {};
    return {
      id: doc.id, consultationId: d.consultationId, partnerCode: d.partnerCode, amount: d.amount,
      sourceSettlementId: d.sourceSettlementId, status: d.status, reason: d.reason,
      createdBy: d.createdBy, createdAt: d.createdAt, applyMonth: d.applyMonth,
      resolvedBy: d.resolvedBy, resolvedAt: d.resolvedAt, resolveReason: d.resolveReason,
    };
  });
  items.sort((a: any, b: any) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime());
  if (isTruncated) (items as any).truncated = true;
  return items;
}

export async function resolveAdjustment(params: {
  consultationId: string;
  action: "apply" | "waive";
  applyMonth?: string;
  actorId: string;
  reason: string;
}): Promise<string> {
  const { consultationId, action, applyMonth, actorId, reason } = params;
  const trimmed = reason?.trim();
  if (!trimmed || trimmed.length < 2 || trimmed.length > 200) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "처리 사유를 2~200자로 입력해야 합니다." });
  }
  if (action === "apply" && (!applyMonth || !/^\d{4}-\d{2}$/.test(applyMonth))) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "적용 월 형식이 올바르지 않습니다(YYYY-MM)." });
  }

  const aRef = firestore.collection("rewardAdjustments").doc(consultationId);
  const mRef = action === "apply" && applyMonth ? firestore.collection("settlements").doc(applyMonth) : null;

  return await firestore.runTransaction(async (tx) => {
    const [aSnap, mSnap] = await Promise.all([tx.get(aRef), mRef ? tx.get(mRef) : Promise.resolve(null)]);
    if (!aSnap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "조정 문서를 찾을 수 없습니다." });
    const aData = aSnap.data() || {};
    if (aData.status !== "candidate") {
      throw new TRPCError({ code: "CONFLICT", message: "대기(candidate) 상태의 차감만 처리할 수 있습니다." });
    }

    if (action === "apply" && mSnap && mSnap.exists) {
      const mData = mSnap.data() || {};
      if (mData.status && mData.status !== "open" && mData.status !== "draft") {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "작성중인 달에만 차감을 넣을 수 있습니다" });
      }
    }

    const now = new Date().toISOString();
    if (action === "apply") {
      tx.update(aRef, {
        status: "approved", applyMonth, resolvedBy: actorId, resolvedAt: now, resolveReason: trimmed, updatedAt: now,
      });
      return "approved";
    } else {
      tx.update(aRef, {
        status: "waived", resolvedBy: actorId, resolvedAt: now, resolveReason: trimmed, updatedAt: now,
      });
      return "waived";
    }
  });
}

export async function listApprovedAdjustmentsForMonth(applyMonth: string, tx?: any): Promise<any[]> {
  const query = firestore.collection("rewardAdjustments").where("applyMonth", "==", applyMonth).limit(301);
  const snap = tx ? await tx.get(query) : await query.get();
  const docs = snap.docs || [];
  if (docs.length > 300) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "이번 달 공제 대상이 300건을 넘어 자동 마감할 수 없습니다 — 개발자 확인 필요",
    });
  }
  return docs
    .map((d: any) => ({ id: d.id, ...d.data() }))
    .filter((d: any) => d.status === "approved");
}
