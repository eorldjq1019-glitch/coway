import { listReferralCodes } from "./partnerReferrals.js";
import { createAuditLog } from "./admin.js";
import { getCommissionTiers, CommissionNotConfiguredError } from "./partnerSettings.js";
import { getMonthlySettlement } from "./partnerSettlements.js";
import { getDecryptedBankAccountForExport } from "./partnerBankAccounts.js";
import { decryptLeadField } from "./leadCrypto.js";
import { getPartnerRealName, csvCell } from "./partnerExportName.js";
import { getMonthProjection } from "./settlementProjection.js";
import { monthKeyKst } from "../../shared/kst.js";
import { computeWithholding } from "../../shared/withholding.js";

export type SettlementRecord = {
  code: string; partnerName: string; bankName: string; accountNumber: string;
  usageCount: number; grossAmount: number; incomeTax: number; localIncomeTax: number; netPayout: number; payoutStatus?: string;
};

export function computeReferralPayout(usageCount: number, commissionPerUnit: number) {
  if (commissionPerUnit === undefined || commissionPerUnit === null || Number.isNaN(commissionPerUnit)) {
    throw new Error("정산 단가가 유효하지 않습니다.");
  }
  const grossAmount = usageCount * commissionPerUnit;
  const { incomeTax, localTax: localIncomeTax } = computeWithholding(grossAmount);
  return { grossAmount, incomeTax, localIncomeTax, netPayout: grossAmount - incomeTax - localIncomeTax };
}

async function assertCommissionConfigured(): Promise<void> {
  let tiers: any[];
  try {
    tiers = (await getCommissionTiers()) as any[];
    if (!tiers || !Array.isArray(tiers) || tiers.length === 0) {
      throw new CommissionNotConfiguredError("수수료 CMS 미설정: 수수료 정책이 설정되지 않아 정산 내보내기를 진행할 수 없습니다.");
    }
  } catch (err: any) {
    if (err?.isCommissionUnset || err?.name === "CommissionNotConfiguredError" || err?.code === "SERVICE_UNAVAILABLE" || err?.message?.includes("수수료 CMS 미설정")) {
      throw new CommissionNotConfiguredError("수수료 CMS 미설정: 수수료 정책이 설정되지 않아 정산 내보내기를 진행할 수 없습니다.");
    }
    throw err;
  }
}

export async function exportPartnerSettlementCsv(params: {
  year: number; month: number; actorId: string; actorEmail?: string | null; branchId?: string;
}): Promise<{ fileName: string; csvContent: string; totalPayout: number; recordCount: number; unregisterCount: number; summary: string }> {

  const ym = `${params.year}-${String(params.month).padStart(2, "0")}`;
  const [codes, monthly] = await Promise.all([
    listReferralCodes().catch(() => []), getMonthlySettlement(ym).catch(() => null),

  ]);
  const isConfirmedMonth = monthly?.status === "confirmed" || monthly?.status === "paid";
  if (!isConfirmedMonth) {
    await assertCommissionConfigured();
  }
  const proj = await getMonthProjection(ym, { branchIds: params.branchId ? [params.branchId] : undefined });

  if (!proj || proj.length === 0) throw new Error("스냅샷이 존재하지 않아 CSV를 생성할 수 없습니다.");

  const defaultPayoutStatus = monthly?.status === "paid" ? "지급완료" : (monthly?.status === "confirmed" ? "지급예정" : "예상");
  const records: SettlementRecord[] = [];
  const seenCodes = new Set<string>();
  let unregisterCount = 0;

  const projMap = new Map<string, typeof proj[0]>();
  for (const p of proj) {
    projMap.set(p.partnerCode, p);
    if ((p as any).partnerId) projMap.set((p as any).partnerId, p);
  }

  const targets = (codes && codes.length > 0) ? codes : proj.map((p) => ({ code: p.partnerCode }));
  for (const c of targets) {
    const partnerKey = (c as any)?.ownerId || (c as any)?.ownerConsultationId || (c as any)?.partnerId || c.code;
    const p = projMap.get(c.code) || (partnerKey ? projMap.get(partnerKey) : undefined);
    if (!p) continue;
    const finalCode = p.partnerCode || c.code;
    if (seenCodes.has(finalCode)) continue;
    seenCodes.add(finalCode);

    let bankName = p.bankName || "계좌 미등록";
    let accountNumber = p.accountNumber ? decryptLeadField(p.accountNumber, false) : "계좌 미등록";
    if (bankName === "계좌 미등록" && partnerKey) {
      const bank = await getDecryptedBankAccountForExport(partnerKey).catch(() => null);
      if (bank) { bankName = bank.bankName; accountNumber = bank.accountNumber; }
    }

    const payoutStatus = p.status === "paid" || monthly?.status === "paid"
      ? "지급완료" : p.status === "confirmed" ? "지급예정" : defaultPayoutStatus;

    const resolvedPartnerName = (await getPartnerRealName((c as any)?.ownerConsultationId ?? null)) ?? p.name ?? (c as any)?.ownerName ?? (c as any)?.label ?? "파트너";
    const usageCount = p.usageCount ?? (p.contracts + p.referrals), grossAmount = p.gross;
    const { incomeTax, localTax: localIncomeTax } = computeWithholding(grossAmount);
    const netPayout = grossAmount - incomeTax - localIncomeTax;

    records.push({
      code: finalCode, partnerName: resolvedPartnerName, bankName, accountNumber,
      usageCount, grossAmount, incomeTax, localIncomeTax, netPayout, payoutStatus,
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
      yearMonth: string; totalDeals: number; totalGrossAmount: number; totalTaxAmount: number; totalNetAmount: number;
      records: SettlementRecord[]; unresolved: number; unresolvedItems: Array<{ consultationId?: string; reason: string; code: string }>;
    }
> {
  let tiers: any[];
  try {
    tiers = (await getCommissionTiers()) as any[];
    if (!tiers || !Array.isArray(tiers) || tiers.length === 0) return { configured: false };
  } catch (err: any) {
    if (err?.isCommissionUnset || err?.name === "CommissionNotConfiguredError" || err?.code === "SERVICE_UNAVAILABLE" || err?.message?.includes("수수료 CMS 미설정")) {
      return { configured: false };
    }
    throw err;
  }

  let totalUnresolved = 0;
  const unresolvedItems: Array<{ consultationId?: string; reason: string; code: string }> = [];
  const { listReferralUsages } = await import("./partnerReferrals.js");
  const usages = (await listReferralUsages().catch(() => [])) || [];
  const monthUsages = usages.filter((u: any) => u.createdAt && monthKeyKst(u.createdAt) === yearMonth);
  if (monthUsages.length > 0) {
    const { firestore } = await import("../_core/firestore.js");
    const { isWonLead } = await import("./partnerSettlements.js");
    const earliestUsageByCid = new Map<string, any>();
    for (const u of monthUsages) {
      if (!u.consultationId) continue;
      const prev = earliestUsageByCid.get(u.consultationId);
      if (!prev || (u.createdAt && prev.createdAt && new Date(u.createdAt).getTime() < new Date(prev.createdAt).getTime())) {
        earliestUsageByCid.set(u.consultationId, u);
      }
    }
    const uniqueCids = Array.from(new Set(monthUsages.map((u: any) => u.consultationId).filter(Boolean)));
    const consultMap = new Map<string, any>();
    await Promise.all(uniqueCids.map(async (cid) => {
      const snap = await firestore.collection("consultationRequests").doc(cid).get();
      if (snap?.exists) consultMap.set(cid, snap.data());
    }));
    for (const u of monthUsages) {
      const cid = u.consultationId;
      const code = u.referralCode || "";
      if (!cid) { unresolvedItems.push({ reason: "missing", code }); totalUnresolved++; continue; }
      if (earliestUsageByCid.get(cid)?.id !== u.id) {
        unresolvedItems.push({ consultationId: cid, reason: "attributedElsewhere", code }); totalUnresolved++; continue;
      }
      const consult = consultMap.get(cid);
      if (!consult) { unresolvedItems.push({ consultationId: cid, reason: "missing", code }); totalUnresolved++; continue; }
      if (!isWonLead(consult)) { unresolvedItems.push({ consultationId: cid, reason: "notWon", code }); totalUnresolved++; }
    }
  }

  const proj = await getMonthProjection(yearMonth, { usages });
  const records: SettlementRecord[] = proj.map((p) => {
    const usageCount = p.usageCount ?? (p.contracts + p.referrals), grossAmount = p.gross;
    const { incomeTax, localTax: localIncomeTax } = computeWithholding(grossAmount);
    const netPayout = grossAmount - incomeTax - localIncomeTax;
    const payoutStatus = p.status === "paid" ? "지급완료" : p.status === "confirmed" ? "지급예정" : "예상";
    return {
      code: p.partnerCode, partnerName: p.name || "파트너", bankName: p.bankName || "계좌 미등록", accountNumber: p.accountNumber || "계좌 미등록",
      usageCount, grossAmount, incomeTax, localIncomeTax, netPayout, payoutStatus,
    };
  });

  const totalDeals = records.reduce((sum, r) => sum + r.usageCount, 0);
  const totalGrossAmount = records.reduce((sum, r) => sum + r.grossAmount, 0);
  const totalTaxAmount = records.reduce((sum, r) => sum + (r.incomeTax + r.localIncomeTax), 0);
  const totalNetAmount = records.reduce((sum, r) => sum + r.netPayout, 0);

  return { yearMonth, totalDeals, totalGrossAmount, totalTaxAmount, totalNetAmount, records, unresolved: totalUnresolved, unresolvedItems };
}
