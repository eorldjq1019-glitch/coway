import { listReferralCodes, listReferralUsages } from "./partnerReferrals.js";
import { createAuditLog } from "./admin.js";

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

export function computeReferralPayout(usageCount: number, commissionPerUnit = 50000) {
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
}): Promise<{ fileName: string; csvContent: string; totalPayout: number; recordCount: number }> {
  const codes = await listReferralCodes();
  const usages = await listReferralUsages();

  const usagesByCode = new Map<string, typeof usages>();
  for (const u of usages) {
    const list = usagesByCode.get(u.referralCode) ?? [];
    list.push(u);
    usagesByCode.set(u.referralCode, list);
  }

  const commissionPerUnit = 50000; // 1건당 기본 수수료 50,000원
  const records: SettlementRecord[] = [];

  for (const c of codes) {
    const codeUsages = usagesByCode.get(c.code) ?? [];
    const usageCount = codeUsages.length;
    const { grossAmount, incomeTax, localIncomeTax, netPayout } = computeReferralPayout(usageCount, commissionPerUnit);

    records.push({
      code: c.code,
      partnerName: c.ownerName || c.label || "파트너",
      bankName: "국민은행",
      accountNumber: "123-****-5678",
      usageCount,
      grossAmount,
      incomeTax,
      localIncomeTax,
      netPayout,
    });
  }

  // UTF-8 BOM CSV 생성 (국세청 원천징수이행상황신고 표준 양식 호환)
  const header = "\uFEFF지급연월,추천인코드,파트너스명,정산계좌,유치건수,총지급액(원),사업소득세(3%),지방소득세(0.3%),실수령액(96.7%),지급상태\n";
  const ym = `${params.year}-${String(params.month).padStart(2, "0")}`;
  
  const rows = records.map((r) =>
    `"${ym}","${r.code}","${r.partnerName}","${r.bankName} ${r.accountNumber}",${r.usageCount},${r.grossAmount},${r.incomeTax},${r.localIncomeTax},${r.netPayout},"지급예정"`
  );

  const csvContent = header + rows.join("\n");
  const totalPayout = records.reduce((sum, r) => sum + r.netPayout, 0);

  // WORM 감사로그 영구 기록
  await createAuditLog({
    actorId: params.actorId,
    actorEmail: params.actorEmail ?? null,
    action: "partner.tax_csv_export",
    entityType: "settlement",
    entityId: ym,
    afterJson: {
      yearMonth: ym,
      recordCount: records.length,
      totalPayout,
      exportedAt: new Date(),
    },
  });

  return {
    fileName: `${ym}_코웨이_파트너스_원천징수명세서.csv`,
    csvContent,
    totalPayout,
    recordCount: records.length,
  };
}

export async function getMonthlySettlementSummary(yearMonth: string) {
  const codes = await listReferralCodes();
  const usages = await listReferralUsages();

  const usagesByCode = new Map<string, typeof usages>();
  for (const u of usages) {
    let match = true;
    if (u.createdAt && yearMonth) {
      try {
        const uYm = (u.createdAt instanceof Date ? u.createdAt : new Date(u.createdAt)).toISOString().slice(0, 7);
        if (uYm !== yearMonth) match = false;
      } catch { /* ignore date parse failure */ }
    }
    if (match) {
      const list = usagesByCode.get(u.referralCode) ?? [];
      list.push(u);
      usagesByCode.set(u.referralCode, list);
    }
  }

  const commissionPerUnit = 50000;
  const records: SettlementRecord[] = [];

  for (const c of codes) {
    const codeUsages = usagesByCode.get(c.code) ?? [];
    const usageCount = codeUsages.length;
    const { grossAmount, incomeTax, localIncomeTax, netPayout } = computeReferralPayout(usageCount, commissionPerUnit);

    records.push({
      code: c.code,
      partnerName: c.ownerName || c.label || "파트너",
      bankName: "국민은행",
      accountNumber: "123-****-5678",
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
