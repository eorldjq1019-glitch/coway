import { Timestamp } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { computeWithholding } from "../../shared/withholding.js";
import { getCommissionTable } from "./partnerSettings.js";
import { resolvePartnerOwnerByCode } from "./partnerOwner.js";
import { getPartnerLabel } from "./partnerExportName.js";
import { readBankAccountForSettlement } from "./partnerBankAccounts.js";
import { encryptLeadField } from "./leadCrypto.js";
import { toRewardItem, computePartnerTotals, summarizeMonth, type RewardItem } from "./rewardCompute.js";
import { listApprovedAdjustmentsForMonth } from "./rewardAdjustments.js";

export function rewardMonthQuery(ym: string) {
  return firestore.collection("consultationRequests").where("rewardPayableMonth", "==", ym).limit(2001);
}

export async function collectRewardItems(ym: string, tx?: any): Promise<RewardItem[]> {
  const snap = tx ? await tx.get(rewardMonthQuery(ym)) : await rewardMonthQuery(ym).get();
  const docs = snap.docs || [];
  if (docs.length > 2000) {
    if (tx) {
      throw new TRPCError({
        code: "PRECONDITION_FAILED",
        message: "이번 달 대상이 2,000건을 넘어 자동 마감할 수 없습니다 — 개발자 확인 필요",
      });
    }
  }
  const items = docs.map((d: any) => toRewardItem(d.id, d.data())).filter(Boolean) as RewardItem[];
  if (docs.length > 2000) {
    (items as any).truncated = true;
  }
  return items;
}

export async function closeMonthRewards(ym: string, closedBy: string, idempotencyKey?: string) {
  const table = await getCommissionTable();
  return firestore.runTransaction(async (tx) => {
    const monthRef = firestore.collection("settlements").doc(ym);
    const monthSnap = await tx.get(monthRef);
    const existing = monthSnap.exists ? monthSnap.data() : null;
    if (idempotencyKey && existing?.idempotencyKey === idempotencyKey) return existing;
    if (existing?.status && existing.status !== "open" && existing.status !== "draft") {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "작성중인 달만 마감할 수 있습니다" });
    }
    const items = await collectRewardItems(ym, tx);
    if (items.some((it) => it.status !== "approved")) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "이미 확정된 보상이 있는 달입니다" });
    }
    const totals = computePartnerTotals(items, table);
    const now = new Date();
    const record = {
      yearMonth: ym, status: "closed" as const, closedAt: Timestamp.fromDate(now), closedBy,
      ...summarizeMonth(totals), confirmedPartners: 0, paidPartners: 0, unresolved: 0,
      updatedAt: Timestamp.fromDate(now), ...(idempotencyKey ? { idempotencyKey } : {}),
    };
    tx.set(monthRef, record, { merge: true });
    return record;
  });
}

export async function confirmPartnerRewards(
  ym: string, partnerCode: string, confirmedBy: string, idempotencyKey?: string
): Promise<{ snapshot: any; isIdempotent: boolean }> {
  const [ownerId, partnerLabel] = await Promise.all([resolvePartnerOwnerByCode(partnerCode), getPartnerLabel(partnerCode)]);
  const [bank, reviewSnap] = await Promise.all([
    readBankAccountForSettlement(ownerId ?? partnerCode),
    ownerId ? firestore.collection("partnerReviews").doc(ownerId).get() : Promise.resolve(null),
  ]);
  if (bank.state === "error") throw new TRPCError({ code: "PRECONDITION_FAILED", message: "계좌 정보를 읽지 못했습니다" });
  if (reviewSnap?.data()?.reviewStatus === "rejected") {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "심사에서 탈락한 파트너는 정산을 확정할 수 없습니다" });
  }

  return firestore.runTransaction(async (tx) => {
    const partnerRef = firestore.collection("partnerSettlements").doc(`${ym}_${partnerCode}`);
    const partnerSnap = await tx.get(partnerRef);
    const pData = partnerSnap.exists ? partnerSnap.data() : null;
    if (pData?.snapshot) {
      if (idempotencyKey && pData.idempotencyKey === idempotencyKey) return { snapshot: pData.snapshot, isIdempotent: true };
      throw new TRPCError({ code: "CONFLICT", message: "이미 확정된 회원입니다" });
    }
    const monthRef = firestore.collection("settlements").doc(ym);
    const codeRef = firestore.collection("referralCodes").doc(partnerCode);
    const [monthSnap, codeSnap, items, approvedAdjustments] = await Promise.all([
      tx.get(monthRef),
      tx.get(codeRef),
      collectRewardItems(ym, tx),
      listApprovedAdjustmentsForMonth(ym, tx),
    ]);
    const mData = monthSnap.exists ? monthSnap.data() : null;
    if (!mData || mData.status !== "closed") {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "마감된 달만 회원별 확정할 수 있습니다" });
    }
    const codeData = codeSnap.exists ? codeSnap.data() : null;
    const branchId = codeData?.branchId ? String(codeData.branchId) : null;

    const myApproved = items.filter((it) => it.partnerCode === partnerCode && it.status === "approved");
    if (myApproved.length === 0) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "확정할 보상이 없습니다" });

    const table = await getCommissionTable();

    const myAdjustments = (approvedAdjustments || [])
      .filter((a: any) => a.partnerCode === partnerCode)
      .map((a: any) => ({
        consultationId: a.consultationId,
        amount: Number(a.amount) || 0,
        sourceSettlementId: a.sourceSettlementId || "",
      }));

    const pt = computePartnerTotals(myApproved, table)[0];
    const adjSum = myAdjustments.reduce((sum: number, a: any) => sum + (Number(a.amount) || 0), 0);
    const gross = pt.grossAmount + adjSum;
    if (gross < 0) {
      throw new TRPCError({
        code: "PRECONDITION_FAILED",
        message: "차감액이 지급액보다 큽니다 — 차감 후보를 면제하거나 다음 달로 미루세요",
      });
    }

    const withh = computeWithholding(gross);
    const netPayout = gross - withh.total;
    const now = new Date();
    const snapshotItems = myApproved.map((it) => {
      const isProductCat = it.pricingMode === "product_category" && typeof it.pricingAmount === "number";
      const itemPrice = isProductCat ? it.pricingAmount : (it.track === "contract" ? pt.contractUnitPrice : pt.referralUnitPrice);
      const mode = isProductCat ? "product_category" : (it.pricingMode || "tier");
      return {
        consultationId: it.consultationId, track: it.track, contractNoLast4: it.contractNoLast4, contractDate: it.contractDate,
        unitPrice: itemPrice, amount: itemPrice, mode,
      };
    });
    const snapshot = {
      partnerId: partnerCode, code: partnerCode, partnerName: partnerLabel,
      bankName: bank.state === "ok" ? bank.bankName : "계좌 미등록",
      accountNumber: bank.state === "ok" && bank.accountNumber ? encryptLeadField(bank.accountNumber) : "계좌 미등록",
      contracts: pt.contracts, referrals: pt.referrals, contractUnitPrice: pt.contractUnitPrice, referralUnitPrice: pt.referralUnitPrice,
      unitPrice: pt.contractUnitPrice, grossAmount: gross, incomeTax: withh.incomeTax, localIncomeTax: withh.localTax,
      withholding: withh.total, netPayout,
      usageCount: pt.contracts + pt.referrals,
      adjustments: myAdjustments,
      items: snapshotItems,
      branchId,
      confirmedAt: now, status: "confirmed" as const,
    };
    tx.set(partnerRef, {
      partnerId: partnerCode, yearMonth: ym, status: "confirmed", confirmedBy, confirmedAt: Timestamp.fromDate(now),
      updatedAt: Timestamp.fromDate(now), snapshot, contracts: pt.contracts, referrals: pt.referrals,
      grossAmount: gross, netAmount: netPayout, branchId, ...(idempotencyKey ? { idempotencyKey } : {}),
    }, { merge: true });
    for (const it of myApproved) {
      const isProductCat = it.pricingMode === "product_category" && typeof it.pricingAmount === "number";
      const uPrice = isProductCat ? it.pricingAmount : (it.track === "contract" ? pt.contractUnitPrice : pt.referralUnitPrice);
      tx.update(firestore.collection("consultationRequests").doc(it.consultationId), {
        rewardStatus: "confirmed", rewardSettlementId: `${ym}_${partnerCode}`,
        rewardUnitPrice: uPrice, rewardAmount: uPrice,
      });
    }
    for (const adj of myAdjustments) {
      tx.update(firestore.collection("rewardAdjustments").doc(adj.consultationId), {
        status: "applied", appliedSettlementId: `${ym}_${partnerCode}`, appliedAt: Timestamp.fromDate(now),
      });
    }
    tx.update(monthRef, { confirmedPartners: (mData.confirmedPartners ?? 0) + 1, updatedAt: Timestamp.fromDate(now) });
    return { snapshot, isIdempotent: false };
  });
}

export async function confirmMonthRewards(ym: string, confirmedBy: string, idempotencyKey?: string) {
  return firestore.runTransaction(async (tx) => {
    const docRef = firestore.collection("settlements").doc(ym);
    const snap = await tx.get(docRef);
    const data = snap.exists ? snap.data() : null;
    if (idempotencyKey && data?.idempotencyKey === idempotencyKey) return data;
    if (!data || data.status !== "closed") {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "마감(closed) 상태의 정산만 확정할 수 있습니다." });
    }
    if ((data.confirmedPartners ?? 0) < (data.totalPartners ?? 0)) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "아직 확정하지 않은 회원이 있습니다" });
    }
    const now = new Date();
    const updateData = {
      status: "confirmed" as const, confirmedBy, confirmedAt: Timestamp.fromDate(now), updatedAt: Timestamp.fromDate(now),
      ...(idempotencyKey ? { idempotencyKey } : {}),
    };
    tx.set(docRef, updateData, { merge: true });
    return { ...data, ...updateData };
  });
}
