import { firestore } from "../_core/firestore.js";
import { listReferralCodes, listReferralUsages } from "./partnerReferrals.js";
import { createAuditLog } from "./admin.js";
import { monthKeyKst } from "../../shared/kst.js";
import { getCommissionTiers, computeCommission } from "./partnerSettings.js";
import { getMonthlySettlement, getPartnerSettlementSnapshots, isWonLead } from "./partnerSettlements.js";
import { getDecryptedBankAccountForExport } from "./partnerBankAccounts.js";
import { decryptLeadField } from "./leadCrypto.js";
import { getPartnerRealName, csvCell } from "./partnerExportName.js";

export type SettlementRecord = {
  code: string; partnerName: string; bankName: string; accountNumber: string;
  usageCount: number; grossAmount: number; incomeTax: number; localIncomeTax: number; netPayout: number;
  payoutStatus?: string;
};

export function computeReferralPayout(usageCount: number, commissionPerUnit: number) {
  if (commissionPerUnit === undefined || commissionPerUnit === null || Number.isNaN(commissionPerUnit)) {
    throw new Error("정산 단가가 유효하지 않습니다.");
  }
  const grossAmount = usageCount * commissionPerUnit;
  const incomeTax = Math.floor(grossAmount * 0.03); // 사업소득세 3%
  const localIncomeTax = Math.floor(grossAmount * 0.003); // 지방소득세 0.3%
  return { grossAmount, incomeTax, localIncomeTax, netPayout: grossAmount - incomeTax - localIncomeTax };
}

export async function exportPartnerSettlementCsv(params: {
  year: number; month: number; actorId: string; actorEmail?: string | null; branchId?: string;
}): Promise<{ fileName: string; csvContent: string; totalPayout: number; recordCount: number; unregisterCount: number; summary: string }> {
  const ym = `${params.year}-${String(params.month).padStart(2, "0")}`;
  const snapshotMap = await getPartnerSettlementSnapshots(ym);
  if (!snapshotMap || snapshotMap.size === 0) {
    throw new Error("스냅샷이 존재하지 않아 CSV를 생성할 수 없습니다.");
  }
  await getCommissionTiers();
  const [codes, monthly] = await Promise.all([listReferralCodes(), getMonthlySettlement(ym)]);

  const defaultPayoutStatus = monthly?.status === "paid" ? "지급완료" : "지급예정";
  const records: SettlementRecord[] = [];
  const seenSnapshots = new Set<any>();
  let unregisterCount = 0;

  for (const c of codes) {
    const partnerKey = (c as any).ownerId || c.ownerConsultationId || (c as any).partnerId || c.code;
    const snap = snapshotMap.get(partnerKey) ?? snapshotMap.get(c.code);
    if (!snap || seenSnapshots.has(snap)) continue;
    seenSnapshots.add(snap);

    if (snap.grossAmount === undefined || snap.grossAmount === null || snap.netPayout === undefined || snap.netPayout === null) {
      throw new Error(`스냅샷 정산 금액이 누락되었습니다: ${c.code}`);
    }

    let bankName = snap.bankName || "계좌 미등록";
    let accountNumber = snap.accountNumber ? decryptLeadField(snap.accountNumber, false) : "계좌 미등록";
    if (bankName === "계좌 미등록") {
      const bank = await getDecryptedBankAccountForExport(partnerKey);
      if (bank) { bankName = bank.bankName; accountNumber = bank.accountNumber; }
    }

    const payoutStatus = snap.status === "paid" || monthly?.status === "paid" ? "지급완료" : (snap.payoutStatus || defaultPayoutStatus);
    const resolvedPartnerName = (await getPartnerRealName(c.ownerConsultationId ?? null)) ?? snap.partnerName ?? c.ownerName ?? c.label ?? "파트너";
    records.push({
      code: snap.code || c.code, partnerName: resolvedPartnerName,
      bankName, accountNumber,
      usageCount: snap.usageCount ?? ((snap.contracts ?? 0) + (snap.referrals ?? 0)), grossAmount: snap.grossAmount,
      incomeTax: snap.incomeTax ?? 0, localIncomeTax: snap.localIncomeTax ?? 0, netPayout: snap.netPayout,
      payoutStatus,
    });
    if (!bankName || bankName === "계좌 미등록") unregisterCount++;
  }

  const header = "\uFEFF지급연월,추천인코드,파트너스명,정산계좌,유치건수,총지급액(원),사업소득세(3%),지방소득세(0.3%),실수령액(96.7%),지급상태\n";
  const rows = records.map((r) =>
    `${csvCell(ym)},${csvCell(r.code)},${csvCell(r.partnerName)},${csvCell(`${r.bankName} ${r.accountNumber}`)},${r.usageCount},${r.grossAmount},${r.incomeTax},${r.localIncomeTax},${r.netPayout},${csvCell(r.payoutStatus || defaultPayoutStatus)}`
  );

  const csvContent = header + rows.join("\n");
  const totalPayout = records.reduce((sum, r) => sum + r.netPayout, 0);

  await createAuditLog({
    actorId: params.actorId, actorEmail: params.actorEmail ?? null, action: "partner.tax_csv_export",
    entityType: "settlement", entityId: ym,
    afterJson: { yearMonth: ym, recordCount: records.length, unregisterCount, totalPayout, exportedAt: new Date() },
  });

  return {
    fileName: `${ym}_코웨이_파트너스_원천징수명세서.csv`, csvContent, totalPayout,
    recordCount: records.length, unregisterCount, summary: `미등록 ${unregisterCount}명`,
  };
}

export async function getMonthlySettlementSummary(yearMonth: string): Promise<
  | { configured: false }
  | {
      yearMonth: string;
      totalDeals: number;
      totalGrossAmount: number;
      totalTaxAmount: number;
      totalNetAmount: number;
      records: SettlementRecord[];
      unresolved: number;
      unresolvedItems: Array<{ consultationId?: string; reason: string; code: string }>;
    }
> {
  let codes, usages, tiers;
  try {
    [codes, usages, tiers] = await Promise.all([listReferralCodes(), listReferralUsages(), getCommissionTiers()]);
  } catch (err: any) {
    if (err?.isCommissionUnset || err?.name === "CommissionNotConfiguredError" || err?.code === "SERVICE_UNAVAILABLE" || err?.message?.includes("수수료 CMS 미설정")) {
      return { configured: false };
    }
    throw err;
  }
  const monthUsages = usages.filter((u) => u.createdAt && monthKeyKst(u.createdAt) === yearMonth);

  const earliestUsageByCid = new Map<string, typeof usages[0]>();
  for (const u of monthUsages) {
    if (!u.consultationId) continue;
    const prev = earliestUsageByCid.get(u.consultationId);
    if (!prev || (u.createdAt && prev.createdAt && new Date(u.createdAt).getTime() < new Date(prev.createdAt).getTime())) {
      earliestUsageByCid.set(u.consultationId, u);
    }
  }

  const consultMap = new Map<string, any>();
  const uniqueCids = Array.from(new Set(monthUsages.map((u) => u.consultationId).filter(Boolean) as string[]));
  await Promise.all(uniqueCids.map(async (cid) => {
    const snap = await firestore.collection("consultationRequests").doc(cid).get();
    if (snap?.exists) consultMap.set(cid, snap.data());
  }));

  const usagesByCode = new Map<string, typeof usages>();
  for (const u of monthUsages) {
    const list = usagesByCode.get(u.referralCode) ?? [];
    list.push(u);
    usagesByCode.set(u.referralCode, list);
  }

  const records: SettlementRecord[] = [];
  let totalUnresolved = 0;
  const unresolvedItems: Array<{ consultationId?: string; reason: string; code: string }> = [];

  for (const c of codes) {
    const codeUsages = usagesByCode.get(c.code) ?? [];
    let wonCount = 0;
    for (const u of codeUsages) {
      const cid = u.consultationId;
      if (!cid) {
        unresolvedItems.push({ reason: "missing", code: c.code });
        totalUnresolved++;
        continue;
      }
      if (earliestUsageByCid.get(cid)?.id !== u.id) {
        unresolvedItems.push({ consultationId: cid, reason: "attributedElsewhere", code: c.code });
        totalUnresolved++;
        continue;
      }
      const consult = consultMap.get(cid);
      if (!consult) {
        unresolvedItems.push({ consultationId: cid, reason: "missing", code: c.code });
        totalUnresolved++;
        continue;
      }
      if (isWonLead(consult)) {
        wonCount++;
      } else {
        unresolvedItems.push({ consultationId: cid, reason: "notWon", code: c.code });
        totalUnresolved++;
      }
    }

    // referral 트랙 데이터 원천 없음 — 사장님 결정 대기(REPORT 후속)
    let commission;
    try {
      commission = computeCommission(tiers, { contracts: wonCount, referrals: 0 });
    } catch (err: any) {
      if (err?.isCommissionUnset || err?.name === "CommissionNotConfiguredError" || err?.code === "SERVICE_UNAVAILABLE" || err?.message?.includes("수수료 CMS 미설정")) {
        return { configured: false };
      }
      throw err;
    }
    const { grossAmount, incomeTax, localIncomeTax, netPayout } = computeReferralPayout(wonCount, commission.contractPerUnit);

    records.push({
      code: c.code, partnerName: c.ownerName || c.label || "파트너",
      bankName: "계좌 미등록", accountNumber: "계좌 미등록",
      usageCount: wonCount, grossAmount, incomeTax, localIncomeTax, netPayout,
    });
  }

  const totalDeals = records.reduce((sum, r) => sum + r.usageCount, 0);
  const totalGrossAmount = records.reduce((sum, r) => sum + r.grossAmount, 0);
  const totalTaxAmount = records.reduce((sum, r) => sum + (r.incomeTax + r.localIncomeTax), 0);
  const totalNetAmount = records.reduce((sum, r) => sum + r.netPayout, 0);

  return {
    yearMonth, totalDeals, totalGrossAmount, totalTaxAmount, totalNetAmount, records,
    unresolved: totalUnresolved, unresolvedItems,
  };
}
