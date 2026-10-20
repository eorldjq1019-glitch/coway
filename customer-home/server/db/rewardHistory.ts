import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { getCommissionTable } from "./partnerSettings.js";
import { computePartnerTotals } from "./rewardCompute.js";
import { collectRewardItems } from "./rewardSettlement.js";
import { resolveOwnerNameMap } from "./referralOwnerName.js";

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

export async function listBoardRows(ym: string, branchId?: string) {
  const monthRes = await listMonthRewardRows(ym);
  const rQuery = branchId
    ? firestore.collection("referralCodes").where("branchId", "==", branchId).limit(2000)
    : firestore.collection("referralCodes").limit(2000);
  const rSnap = await rQuery.get();
  const rowMap = new Map<string, any>();
  for (const row of monthRes.rows) {
    rowMap.set(row.partnerCode, row);
  }
  const rRaw = (rSnap.docs || []).map((doc) => {
    const d = doc.data() || {};
    return { ...d, code: d.code || doc.id };
  });
  const nameMap = await resolveOwnerNameMap(rRaw);
  const rMap = new Map<string, any>();
  for (const doc of rSnap.docs || []) {
    const d = doc.data() || {};
    const code = d.code || doc.id;
    if (code) rMap.set(code, { ...d, code, ownerName: nameMap.get(code) || d.ownerName });
  }

  const codes = branchId
    ? Array.from(rMap.keys())
    : Array.from(new Set([...Array.from(rMap.keys()), ...Array.from(rowMap.keys())]));
  codes.sort();

  const items = codes.map((code) => {
    const r = rMap.get(code) || {};
    const row = rowMap.get(code);
    const cowaySellerCode = r.cowaySellerCode || "";
    return {
      partnerId: code,
      name: r.ownerName || r.label || "파트너",
      cowaySellerCode,
      contracts: row?.contracts ?? 0,
      referrals: row?.referrals ?? 0,
      estimated: row?.grossAmount ?? 0,
      hqAmount: row?.netAmount ?? 0,
      confirmedAt: row?.confirmedAt ?? null,
      paidAt: row?.paidAt ?? null,
      rewardStatus: row?.status ?? "none",
      lostStageCount: row?.lostStageCount ?? 0,
      unmapped: !cowaySellerCode,
      branchId: r.branchId || null,
    };
  });

  return { status: monthRes.status, items };
}

export const rewardHistoryOps = {
  listBoardRows,
};

export async function monthRewardSummary(ym: string, branchId?: string) {
  try {
    const { items } = await rewardHistoryOps.listBoardRows(ym, branchId);
    let totalContracts = 0;
    let totalReferrals = 0;
    let totalGrossAmount = 0;
    let totalNetAmount = 0;
    const records = [];
    for (const it of items) {
      const deals = (it.contracts ?? 0) + (it.referrals ?? 0);
      totalContracts += it.contracts ?? 0;
      totalReferrals += it.referrals ?? 0;
      totalGrossAmount += it.estimated ?? 0;
      totalNetAmount += it.hqAmount ?? 0;
      if (deals > 0) {
        const est = it.estimated ?? 0;
        records.push({
          code: it.partnerId,
          partnerName: it.name,
          bankName: "—",
          accountNumber: "—",
          usageCount: deals,
          contracts: it.contracts ?? 0,
          referrals: it.referrals ?? 0,
          grossAmount: est,
          incomeTax: Math.floor(est * 0.03),
          localIncomeTax: Math.floor(est * 0.003),
          netPayout: it.hqAmount ?? 0,
          rewardStatus: it.rewardStatus,
        });
      }
    }
    return {
      configured: true as const,
      yearMonth: ym,
      totalDeals: totalContracts + totalReferrals,
      totalContracts,
      totalReferrals,
      totalGrossAmount,
      totalTaxAmount: totalGrossAmount - totalNetAmount,
      totalNetAmount,
      records,
    };
  } catch (err: any) {
    if (err?.name === "CommissionNotConfiguredError" || err?.isCommissionUnset || err?.message?.includes("수수료 CMS 미설정")) {
      return { configured: false as const };
    }
    throw err;
  }
}

