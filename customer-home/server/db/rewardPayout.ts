import { TRPCError } from "@trpc/server";
import { FieldValue } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { computeWithholding } from "../../shared/withholding.js";

export function recalcSnapshot(snapshot: any): any {
  const live = (snapshot?.items || []).filter((i: any) => i && i.cancelled !== true);
  let gross = live.reduce((s: number, i: any) => s + (Number(i.amount ?? i.unitPrice) || 0), 0);
  if (Array.isArray(snapshot?.adjustments)) {
    for (const a of snapshot.adjustments) gross += Number(a.amount) || 0;
  }
  if (gross < 0) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "차감액이 지급액보다 큽니다" });
  const w = computeWithholding(gross);
  return {
    ...snapshot, grossAmount: gross, incomeTax: w.incomeTax, localIncomeTax: w.localTax, withholding: w.total, netPayout: gross - w.total,
    contracts: live.filter((i: any) => (i.track || "contract") === "contract").length,
    referrals: live.filter((i: any) => i.track === "referral").length,
  };
}

export async function setPartnerPaid(params: {
  yearMonth: string; partnerCode: string; paid: boolean; actorId: string; reason?: string;
}): Promise<{ status: string; monthStatus: string; paidPartners?: number }> {
  const { yearMonth, partnerCode, paid, actorId, reason } = params;
  const trimmed = reason?.trim();
  if (!paid && (!trimmed || trimmed.length < 2 || trimmed.length > 200)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "미지급 처리 시 사유를 2~200자로 입력해야 합니다." });
  }
  const mRef = firestore.collection("settlements").doc(yearMonth);
  const pRef = firestore.collection("partnerSettlements").doc(`${yearMonth}_${partnerCode}`);

  return await firestore.runTransaction(async (tx) => {
    const [mSnap, pSnap] = await Promise.all([tx.get(mRef), tx.get(pRef)]);
    const mData = mSnap.data() || {}, pData = pSnap.data() || {};
    if (!mSnap.exists || (mData.status !== "confirmed" && mData.status !== "paid")) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "확정된 달만 지급 처리할 수 있습니다" });
    }
    if (!pSnap.exists || (pData.status !== "confirmed" && pData.status !== "paid")) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "확정된 회원 정산만 지급 처리할 수 있습니다" });
    }
    const targetStatus = paid ? "paid" : "confirmed";
    if (pData.status === targetStatus) return { status: pData.status, monthStatus: mData.status };

    const live = (pData.snapshot?.items || []).filter((i: any) => i && i.cancelled !== true && i.consultationId);
    const cRefs = Array.from(new Set(live.map((i: any) => i.consultationId))).map((id: any) => firestore.collection("consultationRequests").doc(id));
    await Promise.all(cRefs.map((r) => tx.get(r)));

    const now = new Date().toISOString();
    const pUp: any = { status: targetStatus, paidAt: paid ? now : FieldValue.delete(), paidBy: paid ? actorId : FieldValue.delete(), unpaidReason: !paid ? trimmed : FieldValue.delete(), updatedAt: now };
    if (pData.snapshot) pUp.snapshot = { ...pData.snapshot, status: targetStatus };
    tx.update(pRef, pUp);
    for (const r of cRefs) tx.update(r, { rewardStatus: targetStatus, updatedAt: now });

    const curPaid = Number(mData.paidPartners) || 0;
    const nextPaid = paid ? curPaid + 1 : Math.max(0, curPaid - 1);
    const confirmedCount = Number(mData.confirmedPartners) || 0;
    const isAllPaid = nextPaid === confirmedCount;
    const nextMStatus = isAllPaid ? "paid" : "confirmed";
    tx.update(mRef, { paidPartners: nextPaid, status: nextMStatus, paidStatus: isAllPaid ? "paid" : FieldValue.delete(), paidAt: isAllPaid ? now : FieldValue.delete(), updatedAt: now });

    return { status: targetStatus, monthStatus: nextMStatus, paidPartners: nextPaid };
  });
}

export async function payAllRemaining(params: {
  yearMonth: string; actorId: string;
}): Promise<{ paidCount: number; failed: Array<{ partnerCode: string; message: string }>; monthStatus: string }> {
  const { yearMonth, actorId } = params;
  const mRef = firestore.collection("settlements").doc(yearMonth);
  const mSnap = await mRef.get();
  const mData = mSnap.data() || {};
  if (!mSnap.exists || (mData.status !== "confirmed" && mData.status !== "paid")) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "확정된 달만 지급 처리할 수 있습니다" });
  }

  const snap = await firestore.collection("partnerSettlements").where("yearMonth", "==", yearMonth).limit(500).get();
  let paidCount = 0;
  const failed: Array<{ partnerCode: string; message: string }> = [];

  for (const doc of snap.docs) {
    const d = doc.data() || {};
    if (d.status === "confirmed") {
      const code = d.partnerCode || d.partnerId || d.code || doc.id.replace(`${yearMonth}_`, "");
      try {
        await setPartnerPaid({ yearMonth, partnerCode: code, paid: true, actorId });
        paidCount++;
      } catch (err: any) {
        failed.push({ partnerCode: code, message: err instanceof Error ? err.message : String(err) });
      }
    }
  }

  const monthStatus = await firestore.runTransaction(async (tx) => {
    const s = await tx.get(mRef);
    const d = s.data() || {};
    if (!s.exists || (d.status !== "confirmed" && d.status !== "paid")) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "확정된 달만 지급 처리할 수 있습니다" });
    }
    if (d.status === "confirmed" && (d.paidPartners ?? 0) >= (d.confirmedPartners ?? 0)) {
      const now = new Date().toISOString();
      tx.update(mRef, { status: "paid", paidStatus: "paid", paidAt: now, updatedAt: now });
      return "paid";
    }
    return (d.status as string) || "confirmed";
  });

  return { paidCount, failed, monthStatus };
}

export async function cancelConfirmedReward(params: {
  consultationId: string; actorId: string; reason: string;
}): Promise<{ result: string; rewardStatus?: string; adjustmentStatus?: string }> {
  const { consultationId, actorId, reason } = params;
  const trimmed = reason?.trim();
  if (!trimmed || trimmed.length < 2 || trimmed.length > 200) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "취소 사유를 2~200자로 입력해야 합니다." });
  }
  const cRef = firestore.collection("consultationRequests").doc(consultationId);

  return await firestore.runTransaction(async (tx) => {
    const cSnap = await tx.get(cRef);
    if (!cSnap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "상담을 찾을 수 없습니다." });
    const cData = cSnap.data() || {};
    const st = cData.rewardStatus;
    if (st !== "confirmed" && st !== "paid") {
      throw new TRPCError({ code: "CONFLICT", message: "확정·지급된 보상만 이 방법으로 취소합니다(그 전은 상담 화면에서)" });
    }

    const setKey = cData.rewardSettlementId;
    const ym = setKey ? setKey.split("_")[0] : "";
    const pRef = setKey ? firestore.collection("partnerSettlements").doc(setKey) : null;
    const mRef = ym ? firestore.collection("settlements").doc(ym) : null;
    const noRef = cData.rewardContractNoKey ? firestore.collection("rewardContractNos").doc(cData.rewardContractNoKey) : null;
    const aRef = firestore.collection("rewardAdjustments").doc(consultationId);

    const [pSnap, mSnap, noSnap, aSnap] = await Promise.all([
      pRef ? tx.get(pRef) : Promise.resolve(null), mRef ? tx.get(mRef) : Promise.resolve(null),
      noRef ? tx.get(noRef) : Promise.resolve(null), tx.get(aRef),
    ]);
    const now = new Date().toISOString();

    if (st === "confirmed") {
      const pData = pSnap?.exists ? pSnap.data() || {} : {};
      const snapObj = pData.snapshot || {};
      const items = Array.isArray(snapObj.items) ? [...snapObj.items] : [];
      const idx = items.findIndex((i: any) => i.consultationId === consultationId);
      if (idx !== -1) items[idx] = { ...items[idx], cancelled: true, cancelReason: trimmed };

      const prevG = Number(pData.grossAmount ?? snapObj.grossAmount) || 0;
      const prevW = Number(pData.withholding ?? snapObj.withholding ?? snapObj.withholdingTax) || computeWithholding(prevG).total;
      const prevN = Number(pData.netAmount ?? snapObj.netPayout ?? snapObj.netAmount) || (prevG - prevW);
      const updatedSnap = recalcSnapshot({ ...snapObj, items });

      if (pRef) {
        tx.update(pRef, {
          snapshot: updatedSnap, grossAmount: updatedSnap.grossAmount, netAmount: updatedSnap.netPayout,
          contracts: updatedSnap.contracts, referrals: updatedSnap.referrals, updatedAt: now,
        });
      }
      if (mRef && mSnap?.exists) {
        const mData = mSnap.data() || {};
        tx.update(mRef, {
          grossAmount: Math.max(0, (Number(mData.grossAmount) || 0) - (prevG - updatedSnap.grossAmount)),
          withholdingTax: Math.max(0, (Number(mData.withholdingTax ?? mData.withholding) || 0) - (prevW - updatedSnap.withholding)),
          netAmount: Math.max(0, (Number(mData.netAmount) || 0) - (prevN - updatedSnap.netPayout)),
          updatedAt: now,
        });
      }
      tx.update(cRef, { rewardStatus: "void", rewardVoidReason: trimmed, rewardVoidedBy: actorId, rewardVoidBy: actorId, rewardVoidedAt: now, rewardVoidAt: now, updatedAt: now });

      if (noRef && noSnap?.exists) {
        const d = noSnap.data() || {};
        if (d.holderConsultationId === consultationId || d.holder === consultationId) tx.update(noRef, { status: "released", updatedAt: now });
      }
      return { result: "removed", rewardStatus: "void" };
    } else {
      if (aSnap?.exists) throw new TRPCError({ code: "CONFLICT", message: "이미 차감 후보가 있습니다" });
      const pData = pSnap?.exists ? pSnap.data() || {} : {};
      const item = (pData.snapshot?.items || []).find((i: any) => i.consultationId === consultationId);
      const rawAmount = cData.rewardAmount ?? item?.amount ?? cData.rewardUnitPrice ?? item?.unitPrice;
      const deductAmount = Number(rawAmount) || 0;
      if (deductAmount <= 0) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "공제 대상 금액이 0원이거나 확인할 수 없어 차감 후보를 생성할 수 없습니다" });
      }

      tx.set(aRef, {
        consultationId, partnerCode: cData.referralCode || "", amount: -Math.abs(deductAmount),
        sourceSettlementId: setKey || "", status: "candidate", reason: trimmed, createdBy: actorId, createdAt: now,
      });
      tx.update(cRef, { rewardAdjustmentId: consultationId, updatedAt: now });
      return { result: "adjustment", adjustmentStatus: "candidate" };
    }
  });
}
