import { TRPCError } from "@trpc/server";
import { computeWithholding } from "../../shared/withholding.js";
import { getMonthProjection } from "./settlementProjection.js";

export async function listMonthRewardRows(ym: string) {
  const proj = await getMonthProjection(ym);
  const rows = proj.map((p) => ({
    partnerCode: p.partnerCode,
    contracts: p.contracts,
    referrals: p.referrals,
    grossAmount: p.gross,
    netAmount: p.net,
    status: p.status === "draft" ? ("approved" as const) : p.status,
    confirmedAt: p.confirmedAt ?? null,
    paidAt: p.paidAt ?? null,
    lostStageCount: p.lostStageCount ?? 0,
  }));
  return { status: proj.status || proj.monthStatus || "open", rows };
}

export async function partnerRewardHistory(partnerCode: string, months: string[]) {
  if (!Array.isArray(months) || months.length === 0 || months.length > 12) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "months는 1~12개 사이여야 합니다" });
  }
  const history = [];
  for (const ym of months) {
    const proj = await getMonthProjection(ym, { partnerCode });
    const p = proj.find((x) => x.partnerCode === partnerCode);
    if (!p || (p.contracts === 0 && p.referrals === 0 && p.gross === 0 && p.status === "draft")) {
      history.push({ yearMonth: ym, contracts: 0, referrals: 0, grossAmount: 0, status: "none", items: [] });
    } else {
      history.push({
        yearMonth: ym,
        contracts: p.contracts,
        referrals: p.referrals,
        grossAmount: p.gross,
        status: p.status === "draft" ? "approved" : p.status,
        items: (p.items || []).map((it) => ({
          consultationId: it.consultationId,
          track: it.track,
          contractNoLast4: it.contractNoLast4,
          contractDate: it.contractDate,
        })),
      });
    }
  }
  return history;
}

export async function listBoardRows(ym: string, branchId?: string) {
  const proj = await getMonthProjection(ym, { branchIds: branchId ? [branchId] : undefined });
  const items = proj.map((p) => {
    const cowaySellerCode = p.cowaySellerCode || "";
    const hasActivity = p.contracts > 0 || p.referrals > 0 || p.gross > 0;
    const rewardStatus = p.status === "draft" ? (hasActivity ? "approved" : "none") : p.status;
    return {
      partnerId: p.partnerCode,
      name: p.name || "파트너",
      cowaySellerCode,
      contracts: p.contracts,
      referrals: p.referrals,
      estimated: p.gross,
      hqAmount: p.net,
      confirmedAt: p.confirmedAt ?? null,
      paidAt: p.paidAt ?? null,
      rewardStatus,
      lostStageCount: p.lostStageCount ?? 0,
      unmapped: !cowaySellerCode,
      branchId: p.branchId || null,
    };
  });
  return { status: proj.status || proj.monthStatus || "open", items };
}

export const rewardHistoryOps = { listBoardRows };

export async function monthRewardSummary(ym: string, branchId?: string) {
  try {
    const { items } = await rewardHistoryOps.listBoardRows(ym, branchId);
    let totalContracts = 0, totalReferrals = 0, totalGrossAmount = 0, totalNetAmount = 0;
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
          code: it.partnerId, partnerName: it.name, bankName: "—", accountNumber: "—",
          usageCount: deals, contracts: it.contracts ?? 0, referrals: it.referrals ?? 0,
          grossAmount: est, incomeTax: computeWithholding(est).incomeTax, localIncomeTax: computeWithholding(est).localTax,
          netPayout: it.hqAmount ?? 0, rewardStatus: it.rewardStatus,
        });
      }
    }
    return {
      configured: true as const,
      yearMonth: ym,
      totalDeals: totalContracts + totalReferrals,
      totalContracts, totalReferrals, totalGrossAmount,
      totalTaxAmount: totalGrossAmount - totalNetAmount, totalNetAmount, records,
    };
  } catch (err: any) {
    if (err?.name === "CommissionNotConfiguredError" || err?.isCommissionUnset || err?.message?.includes("수수료 CMS 미설정")) {
      return { configured: false as const };
    }
    throw err;
  }
}
