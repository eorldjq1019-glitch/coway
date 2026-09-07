import { listReferralCodes, listReferralUsages } from "./partnerReferrals.js";
import { createAuditLog } from "./admin.js";
import { monthKeyKst } from "../../shared/kst.js";
import { getDecryptedBankAccountForExport } from "./partnerBankAccounts.js";
import { getCommissionTiers } from "./partnerSettings.js";
import { DEFAULT_COMMISSION } from "../../shared/commissionDefaults.js";

export type SettlementRecord = {
  code: string;
  partnerName: string;
  bankName: string;
  accountNumber: string;
  usageCount: number;
  grossAmount: number;
  incomeTax: number;
  localIncomeTax: number;
  netPayout: number;
};

export function computeReferralPayout(usageCount: number, commissionPerUnit: number = DEFAULT_COMMISSION.perUnitKrw) {
  const grossAmount = usageCount * commissionPerUnit;
  const incomeTax = Math.floor(grossAmount * 0.03); // 사업소득세 3%
  const localIncomeTax = Math.floor(grossAmount * 0.003); // 지방소득세 0.3%
  const netPayout = grossAmount - incomeTax - localIncomeTax; // 실수령 96.7%
  return { grossAmount, incomeTax, localIncomeTax, netPayout };
}

export async function exportPartnerSettlementCsv(params: {
  year: number;
  month: number;
  actorId: string;
  actorEmail?: string | null;
  branchId?: string;
}): Promise<{
  fileName: string;
  csvContent: string;
  totalPayout: number;
  recordCount: number;
  unregisterCount: number;
  summary: string;
}> {
  const tiers = await getCommissionTiers();
  const codes = await listReferralCodes();
  const usages = await listReferralUsages();
  const ym = `${params.year}-${String(params.month).padStart(2, "0")}`;

  const usagesByCode = new Map<string, typeof usages>();
  for (const u of usages) {
    if (u.createdAt && monthKeyKst(u.createdAt) === ym) {
      const list = usagesByCode.get(u.referralCode) ?? [];
      list.push(u);
      usagesByCode.set(u.referralCode, list);
    }
  }

  const sorted = [...tiers].sort((a, b) => (b.minLeads ?? 0) - (a.minLeads ?? 0));
  const defaultTier = sorted[sorted.length - 1];
  const defaultCommissionPerUnit = (defaultTier as any)?.perUnitKrw ?? DEFAULT_COMMISSION.perUnitKrw;
  const records: SettlementRecord[] = [];
  let unregisterCount = 0;

  for (const c of codes) {
    const codeUsages = usagesByCode.get(c.code) ?? [];
    const usageCount = codeUsages.length;
    const matchedTier = sorted.find((t) => usageCount >= (t.minLeads ?? 0)) ?? defaultTier;
    const commissionPerUnit = (matchedTier as any)?.perUnitKrw ?? defaultCommissionPerUnit;
    const { grossAmount, incomeTax, localIncomeTax, netPayout } = computeReferralPayout(usageCount, commissionPerUnit);

    const partnerKey = (c as any).ownerId || c.ownerConsultationId || (c as any).partnerId || c.code;
    const bank = await getDecryptedBankAccountForExport(partnerKey);

    let bankName = "계좌 미등록";
    let accountNumber = "계좌 미등록";
    if (bank) {
      bankName = bank.bankName;
      accountNumber = bank.accountNumber;
    } else {
      unregisterCount++;
    }

    records.push({
      code: c.code,
      partnerName: c.ownerName || c.label || "파트너",
      bankName,
      accountNumber,
      usageCount,
      grossAmount,
      incomeTax,
      localIncomeTax,
      netPayout,
    });
  }

  const header = "\uFEFF지급연월,추천인코드,파트너스명,정산계좌,유치건수,총지급액(원),사업소득세(3%),지방소득세(0.3%),실수령액(96.7%),지급상태\n";
  const rows = records.map((r) =>
    `"${ym}","${r.code}","${r.partnerName}","${r.bankName} ${r.accountNumber}",${r.usageCount},${r.grossAmount},${r.incomeTax},${r.localIncomeTax},${r.netPayout},"지급예정"`
  );

  const csvContent = header + rows.join("\n");
  const totalPayout = records.reduce((sum, r) => sum + r.netPayout, 0);

  await createAuditLog({
    actorId: params.actorId,
    actorEmail: params.actorEmail ?? null,
    action: "partner.tax_csv_export",
    entityType: "settlement",
    entityId: ym,
    afterJson: {
      yearMonth: ym,
      recordCount: records.length,
      unregisterCount,
      totalPayout,
      exportedAt: new Date(),
    },
  });

  return {
    fileName: `${ym}_코웨이_파트너스_원천징수명세서.csv`,
    csvContent,
    totalPayout,
    recordCount: records.length,
    unregisterCount,
    summary: `미등록 ${unregisterCount}명`,
  };
}

export async function getMonthlySettlementSummary(yearMonth: string) {
  const codes = await listReferralCodes();
  const usages = await listReferralUsages();

  const usagesByCode = new Map<string, typeof usages>();
  for (const u of usages) {
    if (u.createdAt && monthKeyKst(u.createdAt) === yearMonth) {
      const list = usagesByCode.get(u.referralCode) ?? [];
      list.push(u);
      usagesByCode.set(u.referralCode, list);
    }
  }

  const tiers = await getCommissionTiers();
  const sorted = [...tiers].sort((a, b) => (b.minLeads ?? 0) - (a.minLeads ?? 0));
  const defaultTier = sorted[sorted.length - 1];
  const defaultCommissionPerUnit = (defaultTier as any)?.perUnitKrw ?? DEFAULT_COMMISSION.perUnitKrw;
  const records: SettlementRecord[] = [];

  for (const c of codes) {
    const codeUsages = usagesByCode.get(c.code) ?? [];
    const usageCount = codeUsages.length;
    const matchedTier = sorted.find((t) => usageCount >= (t.minLeads ?? 0)) ?? defaultTier;
    const commissionPerUnit = (matchedTier as any)?.perUnitKrw ?? defaultCommissionPerUnit;
    const { grossAmount, incomeTax, localIncomeTax, netPayout } = computeReferralPayout(usageCount, commissionPerUnit);

    records.push({
      code: c.code,
      partnerName: c.ownerName || c.label || "파트너",
      bankName: "계좌 미등록",
      accountNumber: "계좌 미등록",
      usageCount,
      grossAmount,
      incomeTax,
      localIncomeTax,
      netPayout,
    });
  }

  const totalDeals = records.reduce((sum, r) => sum + r.usageCount, 0);
  const totalGrossAmount = records.reduce((sum, r) => sum + r.grossAmount, 0);
  const totalTaxAmount = records.reduce((sum, r) => sum + (r.incomeTax + r.localIncomeTax), 0);
  const totalNetAmount = records.reduce((sum, r) => sum + r.netPayout, 0);

  return {
    yearMonth,
    totalDeals,
    totalGrossAmount,
    totalTaxAmount,
    totalNetAmount,
    records,
  };
}
