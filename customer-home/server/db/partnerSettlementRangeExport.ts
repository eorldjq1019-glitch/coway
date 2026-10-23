import { TRPCError } from "@trpc/server";
import { createAuditLog } from "./admin.js";
import { csvCell } from "./partnerExportName.js";
import { buildMonthSettlementRows, type MonthSettlementRow } from "./partnerSettlementRows.js";

export interface RangeExportParams {
  fromYm: string;
  toYm: string;
  branchId?: string;
  actorId: string;
  actorEmail?: string | null;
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

  const header = "\uFEFF지급월,세컨드잡 이름,코드,정산 계좌,예금주,건수,지급액,소득세(3%),지방소득세(소득세의 10%),원천징수 합계,실지급액,지급 상태\n";
  const rows: string[] = [];
  let grandUsage = 0, grandGross = 0, grandIncome = 0, grandLocal = 0, grandWithholding = 0, grandNet = 0;
  let totalRecords = 0, unregisterCount = 0;
  const collectedCodes: string[] = [];

  for (const ym of months) {
    let monthRecords: MonthSettlementRow[] = [];
    try {
      const monthResult = await buildMonthSettlementRows({ ym, branchId });
      monthRecords = monthResult.rows;
      unregisterCount += monthResult.unregisterCount;
    } catch (err: any) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: `${ym} 정산 내역 내보내기 실패: ${err?.message || "스냅샷 없음"}`,
        cause: err,
      });
    }

    let mUsage = 0, mGross = 0, mIncome = 0, mLocal = 0, mWithholding = 0, mNet = 0;
    for (const r of monthRecords) {
      if (r.code) collectedCodes.push(r.code);
      rows.push(
        `${csvCell(r.ym)},${csvCell(r.partnerName)},${csvCell(r.code)},${csvCell(`${r.bankName} ${r.accountNumber}`)},${csvCell(r.accountHolder ?? "")},${r.usageCount},${r.grossAmount},${r.incomeTax},${r.localTax},${r.withholdingTotal},${r.netPayout},${csvCell(r.payoutStatus)}`
      );
      mUsage += r.usageCount; mGross += r.grossAmount; mIncome += r.incomeTax;
      mLocal += r.localTax; mWithholding += r.withholdingTotal; mNet += r.netPayout;
    }

    const subMonthNum = parseInt(ym.slice(5), 10);
    rows.push(`${csvCell(`${subMonthNum}월 소계`)},,,,,${mUsage},${mGross},${mIncome},${mLocal},${mWithholding},${mNet},`);

    grandUsage += mUsage; grandGross += mGross; grandIncome += mIncome;
    grandLocal += mLocal; grandWithholding += mWithholding; grandNet += mNet;
    totalRecords += monthRecords.length;
  }

  rows.push(`${csvCell("전체 합계")},,,,,${grandUsage},${grandGross},${grandIncome},${grandLocal},${grandWithholding},${grandNet},`);
  const csvContent = header + rows.join("\n");
  const sortedCodes = Array.from(new Set(collectedCodes)).sort((a, b) => a.localeCompare(b));
  const isTruncated = sortedCodes.length > 500;
  const partnerCodes = isTruncated ? sortedCodes.slice(0, 500) : sortedCodes;

  await createAuditLog({
    actorId, actorEmail: actorEmail ?? null, action: "partner.tax_csv_export",
    entityType: "settlement", entityId: `${fromYm}~${toYm}`,
    afterJson: { fromYm, toYm, range: `${fromYm}~${toYm}`, recordCount: totalRecords, unregisterCount, totalPayout: grandNet, partnerCodes, ...(isTruncated ? { partnerCodesTruncated: true } : {}), exportedAt: new Date() },
  });

  return {
    fileName: `${fromYm}~${toYm}_코웨이_세컨드잡_정산내역.csv`,
    csvContent, totalPayout: grandNet, recordCount: totalRecords, unregisterCount,
    summary: `${months.length}개월 (${fromYm}~${toYm})`,
  };
}
