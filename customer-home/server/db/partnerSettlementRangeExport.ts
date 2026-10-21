import { TRPCError } from "@trpc/server";
import { listReferralCodes } from "./partnerReferrals.js";
import { createAuditLog } from "./admin.js";
import { getCommissionTiers } from "./partnerSettings.js";
import { getMonthlySettlement } from "./partnerSettlements.js";
import { getDecryptedBankAccountForExport } from "./partnerBankAccounts.js";
import { decryptLeadField } from "./leadCrypto.js";
import { getPartnerRealName, csvCell } from "./partnerExportName.js";
import { getMonthProjection } from "./settlementProjection.js";
import { computeWithholding } from "../../shared/withholding.js";

export interface RangeExportParams {
  fromYm: string;
  toYm: string;
  branchId?: string;
  actorId: string;
  actorEmail?: string | null;
}

interface MonthExportRecord {
  ym: string;
  code: string;
  partnerName: string;
  bankName: string;
  accountNumber: string;
  usageCount: number;
  grossAmount: number;
  incomeTax: number;
  localTax: number;
  withholdingTotal: number;
  netPayout: number;
  payoutStatus: string;
}

export async function exportPartnerSettlementRangeCsv(params: RangeExportParams) {
  const { fromYm, toYm, branchId, actorId, actorEmail } = params;
  if (!/^\d{4}-\d{2}$/.test(fromYm) || !/^\d{4}-\d{2}$/.test(toYm)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "조회 월 형식(YYYY-MM)이 올바르지 않습니다." });
  }
  if (fromYm > toYm) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "시작월이 종료월보다 클 수 없습니다." });
  }

  const [fy, fm] = fromYm.split("-").map(Number);
  const [ty, tm] = toYm.split("-").map(Number);
  const monthCount = (ty - fy) * 12 + (tm - fm) + 1;
  if (monthCount > 12) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "조회 기간은 최대 12개월까지 가능합니다." });
  }

  const months: string[] = [];
  let cy = fy, cm = fm;
  for (let i = 0; i < monthCount; i++) {
    months.push(`${cy}-${String(cm).padStart(2, "0")}`);
    cm++;
    if (cm > 12) { cm = 1; cy++; }
  }

  const header = "\uFEFF지급월,세컨드잡 이름,코드,정산 계좌,건수,지급액,소득세(3%),지방소득세(소득세의 10%),원천징수 합계,실지급액,지급 상태\n";
  const rows: string[] = [];
  let grandUsage = 0, grandGross = 0, grandIncome = 0, grandLocal = 0, grandWithholding = 0, grandNet = 0;
  let totalRecords = 0, unregisterCount = 0;

  for (const ym of months) {
    let monthRecords: MonthExportRecord[] = [];
    try {
      const [codes, monthly] = await Promise.all([
        listReferralCodes().catch(() => []),
        getMonthlySettlement(ym).catch(() => null),
      ]);
      const isConfirmedMonth = monthly?.status === "confirmed" || monthly?.status === "paid";
      if (!isConfirmedMonth) {
        const tiers = (await getCommissionTiers().catch(() => null)) as any[];
        if (!tiers || !Array.isArray(tiers) || tiers.length === 0) {
          throw new Error("수수료 CMS 미설정: 수수료 정책이 설정되지 않았습니다.");
        }
      }
      const proj = await getMonthProjection(ym, { branchIds: branchId ? [branchId] : undefined });
      if (!proj || proj.length === 0) {
        throw new Error("스냅샷이 존재하지 않습니다.");
      }

      const defaultStatus = monthly?.status === "paid" ? "지급완료" : (monthly?.status === "confirmed" ? "지급예정" : "예상");
      const projMap = new Map<string, typeof proj[0]>();
      for (const p of proj) {
        projMap.set(p.partnerCode, p);
        if ((p as any).partnerId) projMap.set((p as any).partnerId, p);
      }
      const seen = new Set<string>();
      const targets = codes && codes.length > 0 ? codes : proj.map((p) => ({ code: p.partnerCode }));

      for (const c of targets) {
        const partnerKey = (c as any)?.ownerId || (c as any)?.ownerConsultationId || (c as any)?.partnerId || c.code;
        const p = projMap.get(c.code) || (partnerKey ? projMap.get(partnerKey) : undefined);
        if (!p) continue;
        const finalCode = p.partnerCode || c.code;
        if (seen.has(finalCode)) continue;
        seen.add(finalCode);

        let bankName = p.bankName || "계좌 미등록";
        let accountNumber = p.accountNumber ? decryptLeadField(p.accountNumber, false) : "계좌 미등록";
        if (bankName === "계좌 미등록" && partnerKey) {
          const bank = await getDecryptedBankAccountForExport(partnerKey).catch(() => null);
          if (bank) { bankName = bank.bankName; accountNumber = bank.accountNumber; }
        }

        const payoutStatus = p.status === "paid" || monthly?.status === "paid"
          ? "지급완료" : p.status === "confirmed" ? "지급예정" : defaultStatus;
        const resolvedName = (await getPartnerRealName((c as any)?.ownerConsultationId ?? null)) ?? p.name ?? (c as any)?.ownerName ?? (c as any)?.label ?? "파트너";
        const usageCount = p.usageCount ?? (p.contracts + p.referrals);
        const grossAmount = p.gross;
        const w = computeWithholding(grossAmount);

        monthRecords.push({
          ym, code: finalCode, partnerName: resolvedName, bankName, accountNumber,
          usageCount, grossAmount, incomeTax: w.incomeTax, localTax: w.localTax,
          withholdingTotal: w.total, netPayout: w.net, payoutStatus,
        });
        if (!bankName || bankName === "계좌 미등록") unregisterCount++;
      }
    } catch (err: any) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: `${ym} 정산 내역 내보내기 실패: ${err?.message || "스냅샷 없음"}`,
        cause: err,
      });
    }

    let mUsage = 0, mGross = 0, mIncome = 0, mLocal = 0, mWithholding = 0, mNet = 0;
    for (const r of monthRecords) {
      rows.push(
        `${csvCell(r.ym)},${csvCell(r.partnerName)},${csvCell(r.code)},${csvCell(`${r.bankName} ${r.accountNumber}`)},${r.usageCount},${r.grossAmount},${r.incomeTax},${r.localTax},${r.withholdingTotal},${r.netPayout},${csvCell(r.payoutStatus)}`
      );
      mUsage += r.usageCount; mGross += r.grossAmount; mIncome += r.incomeTax;
      mLocal += r.localTax; mWithholding += r.withholdingTotal; mNet += r.netPayout;
    }

    const subMonthNum = parseInt(ym.slice(5), 10);
    rows.push(`${csvCell(`${subMonthNum}월 소계`)},,,,${mUsage},${mGross},${mIncome},${mLocal},${mWithholding},${mNet},`);

    grandUsage += mUsage; grandGross += mGross; grandIncome += mIncome;
    grandLocal += mLocal; grandWithholding += mWithholding; grandNet += mNet;
    totalRecords += monthRecords.length;
  }

  rows.push(`${csvCell("전체 합계")},,,,${grandUsage},${grandGross},${grandIncome},${grandLocal},${grandWithholding},${grandNet},`);
  const csvContent = header + rows.join("\n");

  await createAuditLog({
    actorId, actorEmail: actorEmail ?? null, action: "partner.tax_csv_export",
    entityType: "settlement", entityId: `${fromYm}~${toYm}`,
    afterJson: { fromYm, toYm, range: `${fromYm}~${toYm}`, recordCount: totalRecords, unregisterCount, totalPayout: grandNet, exportedAt: new Date() },
  });

  return {
    fileName: `${fromYm}~${toYm}_코웨이_세컨드잡_정산내역.csv`,
    csvContent, totalPayout: grandNet, recordCount: totalRecords, unregisterCount,
    summary: `${months.length}개월 (${fromYm}~${toYm})`,
  };
}
