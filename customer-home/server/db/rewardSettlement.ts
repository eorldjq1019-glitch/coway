import { Timestamp } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { computeWithholding } from "../../shared/withholding.js";
import { getCommissionTable } from "./partnerSettings.js";
import { resolvePartnerOwnerByCode } from "./partnerOwner.js"; import { getPartnerLabel } from "./partnerExportName.js";
import { getDecryptedBankAccountForExport } from "./partnerBankAccounts.js"; import { encryptLeadField } from "./leadCrypto.js";
import { toRewardItem, computePartnerTotals, summarizeMonth, type RewardItem } from "./rewardCompute.js";

export function rewardMonthQuery(ym: string) {
  return firestore.collection("consultationRequests").where("rewardPayableMonth", "==", ym).limit(2000);
}

export async function collectRewardItems(ym: string, tx?: any): Promise<RewardItem[]> {
  const snap = tx ? await tx.get(rewardMonthQuery(ym)) : await rewardMonthQuery(ym).get();
  return (snap.docs || []).map((d: any) => toRewardItem(d.id, d.data())).filter(Boolean) as RewardItem[];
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
  const [bank, table] = await Promise.all([getDecryptedBankAccountForExport(ownerId ?? partnerCode), getCommissionTable()]);

  return firestore.runTransaction(async (tx) => {
    const monthRef = firestore.collection("settlements").doc(ym);
    const partnerRef = firestore.collection("partnerSettlements").doc(`${ym}_${partnerCode}`);
    const [monthSnap, partnerSnap, items] = await Promise.all([tx.get(monthRef), tx.get(partnerRef), collectRewardItems(ym, tx)]);
    const mData = monthSnap.exists ? monthSnap.data() : null;
    if (!mData || mData.status !== "closed") {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "마감된 달만 회원별 확정할 수 있습니다" });
    }
    const pData = partnerSnap.exists ? partnerSnap.data() : null;
    if (pData?.snapshot) {
      if (idempotencyKey && pData.idempotencyKey === idempotencyKey) return { snapshot: pData.snapshot, isIdempotent: true };
      throw new TRPCError({ code: "CONFLICT", message: "이미 확정된 회원입니다" });
    }
    const myApproved = items.filter((it) => it.partnerCode === partnerCode && it.status === "approved");
    if (myApproved.length === 0) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "확정할 보상이 없습니다" });

    const pt = computePartnerTotals(myApproved, table)[0];
    const withh = computeWithholding(pt.grossAmount);
    const netPayout = pt.grossAmount - withh.total;
    const now = new Date();
    const snapshot = {
      partnerId: partnerCode, code: partnerCode, partnerName: partnerLabel, bankName: bank?.bankName || "계좌 미등록",
      accountNumber: bank?.accountNumber && bank.accountNumber !== "계좌 미등록" ? encryptLeadField(bank.accountNumber) : "계좌 미등록",
      contracts: pt.contracts, referrals: pt.referrals, contractUnitPrice: pt.contractUnitPrice, referralUnitPrice: pt.referralUnitPrice,
      unitPrice: pt.contractUnitPrice, grossAmount: pt.grossAmount, incomeTax: withh.incomeTax, localIncomeTax: withh.localTax,
      withholding: withh.total, netPayout,
      items: myApproved.map((it) => ({
        consultationId: it.consultationId, track: it.track, contractNoLast4: it.contractNoLast4, contractDate: it.contractDate,
        unitPrice: it.track === "contract" ? pt.contractUnitPrice : pt.referralUnitPrice,
      })),
      confirmedAt: now, status: "confirmed" as const,
    };
    tx.set(partnerRef, {
      partnerId: partnerCode, yearMonth: ym, status: "confirmed", confirmedBy, confirmedAt: Timestamp.fromDate(now),
      updatedAt: Timestamp.fromDate(now), snapshot, contracts: pt.contracts, referrals: pt.referrals,
      grossAmount: pt.grossAmount, netAmount: netPayout, ...(idempotencyKey ? { idempotencyKey } : {}),
    }, { merge: true });
    for (const it of myApproved) {
      tx.update(firestore.collection("consultationRequests").doc(it.consultationId), {
        rewardStatus: "confirmed", rewardSettlementId: `${ym}_${partnerCode}`,
        rewardUnitPrice: it.track === "contract" ? pt.contractUnitPrice : pt.referralUnitPrice,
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

export async function listMonthRewardRows(ym: string) {
  const monthSnap = await firestore.collection("settlements").doc(ym).get();
  const monthStatus = monthSnap.exists ? (monthSnap.data()?.status || "open") : "open";
  const [items, pSnap] = await Promise.all([
    collectRewardItems(ym), firestore.collection("partnerSettlements").where("yearMonth", "==", ym).limit(2000).get(),
  ]);
  const partnerDocs = new Map<string, any>();
  for (const d of pSnap.docs || []) {
    const data = d.data();
    partnerDocs.set(data.partnerId || data.code || d.id.replace(`${ym}_`, ""), data);
  }
  const codes = Array.from(new Set([...items.map((i) => i.partnerCode), ...Array.from(partnerDocs.keys())])).filter(Boolean).sort();
  let table: unknown = null;
  const rows = [];
  for (const code of codes) {
    const pDoc = partnerDocs.get(code);
    const myItems = items.filter((it) => it.partnerCode === code);
    const lostStageCount = myItems.filter((it) => it.leadStage === "lost").length;
    if (pDoc?.snapshot && (pDoc.status === "confirmed" || pDoc.status === "paid")) {
      const s = pDoc.snapshot;
      rows.push({
        partnerCode: code, contracts: s.contracts ?? pDoc.contracts ?? 0, referrals: s.referrals ?? pDoc.referrals ?? 0,
        grossAmount: s.grossAmount ?? pDoc.grossAmount ?? 0,
        netAmount: s.netPayout ?? pDoc.netAmount ?? (s.grossAmount ? s.grossAmount - (s.withholding ?? 0) : 0),
        status: pDoc.status,
        confirmedAt: pDoc.confirmedAt?.toDate ? pDoc.confirmedAt.toDate().toISOString() : (pDoc.confirmedAt ?? null),
        paidAt: pDoc.paidAt?.toDate ? pDoc.paidAt.toDate().toISOString() : (pDoc.paidAt ?? null),
        lostStageCount,
      });
    } else {
      if (!table) table = await getCommissionTable();
      const pt = computePartnerTotals(myItems, table)[0];
      rows.push({
        partnerCode: code, contracts: pt?.contracts ?? 0, referrals: pt?.referrals ?? 0,
        grossAmount: pt?.grossAmount ?? 0, netAmount: pt?.netAmount ?? 0,
        status: "approved" as const, confirmedAt: null, paidAt: null, lostStageCount,
      });
    }
  }
  return { status: monthStatus, rows };
}

export async function partnerRewardHistory(partnerCode: string, months: string[]) {
  if (!Array.isArray(months) || months.length === 0 || months.length > 12) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "months는 1~12개 사이여야 합니다" });
  }
  let table: unknown = null;
  const history = [];
  for (const ym of months) {
    const pSnap = await firestore.collection("partnerSettlements").doc(`${ym}_${partnerCode}`).get();
    const pData = pSnap.data();
    if (pSnap.exists && pData?.snapshot) {
      const s = pData.snapshot;
      history.push({
        yearMonth: ym, contracts: s.contracts ?? 0, referrals: s.referrals ?? 0, grossAmount: s.grossAmount ?? 0,
        status: pData.status ?? s.status ?? "confirmed",
        items: (s.items || []).map((it: any) => ({
          consultationId: it.consultationId, track: it.track, contractNoLast4: it.contractNoLast4, contractDate: it.contractDate,
        })),
      });
    } else {
      const monthItems = await collectRewardItems(ym);
      const myItems = monthItems.filter((it) => it.partnerCode === partnerCode);
      if (myItems.length === 0) {
        history.push({ yearMonth: ym, contracts: 0, referrals: 0, grossAmount: 0, status: "none", items: [] });
      } else {
        if (!table) table = await getCommissionTable();
        const pt = computePartnerTotals(myItems, table)[0];
        history.push({
          yearMonth: ym, contracts: pt?.contracts ?? 0, referrals: pt?.referrals ?? 0, grossAmount: pt?.grossAmount ?? 0,
          status: "approved",
          items: myItems.map((it) => ({
            consultationId: it.consultationId, track: it.track, contractNoLast4: it.contractNoLast4, contractDate: it.contractDate,
          })),
        });
      }
    }
  }
  return history;
}
