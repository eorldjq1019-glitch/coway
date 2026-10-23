import { listReferralCodes } from "./partnerReferrals.js";
import { getCommissionTiers, CommissionNotConfiguredError } from "./partnerSettings.js";
import { getMonthlySettlement } from "./partnerSettlements.js";
import { getDecryptedBankAccountForExport } from "./partnerBankAccounts.js";
import { decryptLeadField } from "./leadCrypto.js";
import { getPartnerRealName } from "./partnerExportName.js";
import { getMonthProjection } from "./settlementProjection.js";
import { computeWithholding } from "../../shared/withholding.js";

export interface MonthSettlementRow {
  ym: string;
  code: string;
  partnerName: string;
  bankName: string;
  accountNumber: string;
  accountHolder?: string;
  usageCount: number;
  grossAmount: number;
  incomeTax: number;
  localIncomeTax: number;
  localTax: number;
  withholdingTotal: number;
  netPayout: number;
  payoutStatus: string;
}

export interface BuildMonthSettlementRowsParams {
  ym: string;
  branchId?: string;
}

export interface BuildMonthSettlementRowsResult {
  ym: string;
  monthly: any;
  isConfirmedMonth: boolean;
  rows: MonthSettlementRow[];
  unregisterCount: number;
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

export async function buildMonthSettlementRows(
  params: BuildMonthSettlementRowsParams
): Promise<BuildMonthSettlementRowsResult> {
  const { ym, branchId } = params;
  const [codes, monthly] = await Promise.all([
    listReferralCodes().catch(() => []),
    getMonthlySettlement(ym).catch(() => null),
  ]);

  const isConfirmedMonth = monthly?.status === "confirmed" || monthly?.status === "paid";
  if (!isConfirmedMonth) {
    await assertCommissionConfigured();
  }

  const proj = await getMonthProjection(ym, { branchIds: branchId ? [branchId] : undefined });

  if (!proj || proj.length === 0) {
    if (isConfirmedMonth) {
      throw new Error(`${ym} 스냅샷이 존재하지 않아 CSV를 생성할 수 없습니다.`);
    }
    return { ym, monthly, isConfirmedMonth, rows: [], unregisterCount: 0 };
  }

  const defaultPayoutStatus = monthly?.status === "paid" ? "지급완료" : (monthly?.status === "confirmed" ? "지급예정" : "예상");
  const rows: MonthSettlementRow[] = [];
  const seenCodes = new Set<string>();
  let unregisterCount = 0;

  const projMap = new Map<string, typeof proj[0]>();
  for (const p of proj) {
    projMap.set(p.partnerCode, p);
    if ((p as any).partnerId) projMap.set((p as any).partnerId, p);
  }

  const targets = (codes && codes.length > 0) ? codes : proj.map((p) => ({ code: p.partnerCode }));
  const liveBankCache = new Map<string, any>();
  for (const c of targets) {
    const partnerKey = (c as any)?.ownerId || (c as any)?.ownerConsultationId || (c as any)?.partnerId || c.code;
    const p = projMap.get(c.code) || (partnerKey ? projMap.get(partnerKey) : undefined);
    if (!p) continue;
    const finalCode = p.partnerCode || c.code;
    if (seenCodes.has(finalCode)) continue;
    seenCodes.add(finalCode);

    let bankName = p.bankName || "계좌 미등록";
    let accountNumber = p.accountNumber ? decryptLeadField(p.accountNumber, false) : "계좌 미등록";
    let accountHolder = "";

    const hasSnapshotBank = Boolean(p.bankName) && p.bankName !== "계좌 미등록";
    if (partnerKey) {
      let liveBank = liveBankCache.get(partnerKey);
      if (liveBank === undefined) {
        liveBank = await getDecryptedBankAccountForExport(partnerKey).catch(() => null);
        liveBankCache.set(partnerKey, liveBank);
      }
      if (hasSnapshotBank) {
        if (liveBank && liveBank.accountNumber === accountNumber) {
          accountHolder = liveBank.accountHolder ?? "";
        }
      } else {
        if (liveBank) {
          bankName = liveBank.bankName;
          accountNumber = liveBank.accountNumber;
          accountHolder = liveBank.accountHolder ?? "";
        }
      }
    }

    const payoutStatus = p.status === "paid" || monthly?.status === "paid"
      ? "지급완료" : p.status === "confirmed" ? "지급예정" : defaultPayoutStatus;

    const resolvedPartnerName = (await getPartnerRealName((c as any)?.ownerConsultationId ?? null)) ?? p.name ?? (c as any)?.ownerName ?? (c as any)?.label ?? "파트너";
    const usageCount = p.usageCount ?? (((p as any).contracts != null || (p as any).referrals != null) ? (((p as any).contracts || 0) + ((p as any).referrals || 0)) : 0);
    const grossAmount = p.gross ?? (p as any).grossAmount ?? 0;

    const isConfirmedRow = isConfirmedMonth || p.status === "confirmed" || p.status === "paid";
    let incomeTax = 0;
    let localIncomeTax = 0;
    let withholdingTotal = 0;
    let netPayout = 0;

    if (isConfirmedRow) {
      const pAny = p as any;
      const s = pAny.snapshot;
      const savedIncome = pAny.incomeTax ?? s?.incomeTax;
      const savedLocal = pAny.localIncomeTax ?? pAny.localTax ?? s?.localIncomeTax ?? s?.localTax;
      const savedWithholding = p.withholding ?? pAny.withholdingTax ?? s?.withholding;
      const savedNet = p.net ?? pAny.netPayout ?? pAny.netAmount ?? s?.netPayout;

      if (savedIncome != null && savedLocal != null) {
        incomeTax = Number(savedIncome);
        localIncomeTax = Number(savedLocal);
        withholdingTotal = savedWithholding != null ? Number(savedWithholding) : (incomeTax + localIncomeTax);
        netPayout = savedNet != null ? Number(savedNet) : (grossAmount - withholdingTotal);
      } else {
        const w = computeWithholding(grossAmount);
        incomeTax = w.incomeTax;
        const targetWithholding = savedWithholding != null ? Number(savedWithholding) : w.total;
        localIncomeTax = targetWithholding - incomeTax;
        withholdingTotal = targetWithholding;
        netPayout = savedNet != null ? Number(savedNet) : (grossAmount - withholdingTotal);
      }
    } else {
      const w = computeWithholding(grossAmount);
      incomeTax = w.incomeTax;
      localIncomeTax = w.localTax;
      withholdingTotal = w.total;
      netPayout = w.net;
    }

    rows.push({
      ym,
      code: finalCode,
      partnerName: resolvedPartnerName,
      bankName,
      accountNumber,
      accountHolder,
      usageCount,
      grossAmount,
      incomeTax,
      localIncomeTax,
      localTax: localIncomeTax,
      withholdingTotal,
      netPayout,
      payoutStatus,
    });
    if (!bankName || bankName === "계좌 미등록") unregisterCount++;
  }

  return { ym, monthly, isConfirmedMonth, rows, unregisterCount };
}
