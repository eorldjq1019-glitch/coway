import { computePartnerTotals, type RewardItem } from "./rewardCompute.js";
import { computeWithholding } from "../../shared/withholding.js";
import { resolveOwnerNameMap } from "./referralOwnerName.js";

export interface ProjectionItem {
  consultationId: string;
  track: "contract" | "referral";
  mode?: string;
  amount: number;
  contractNoLast4?: string;
  contractDate?: string;
}

export interface PartnerProjection {
  partnerCode: string;
  name: string;
  branchId: string | null;
  status: "draft" | "confirmed" | "paid";
  contracts: number;
  referrals: number;
  gross: number;
  withholding: number;
  net: number;
  items: ProjectionItem[];
  source: "snapshot" | "computed";
  truncated?: boolean;
  cowaySellerCode?: string;
  confirmedAt?: string | null;
  paidAt?: string | null;
  lostStageCount?: number;
  bankName?: string;
  accountNumber?: string;
  usageCount?: number;
}

export type MonthProjectionResult = PartnerProjection[] & {
  status: string;
  monthStatus: string;
  truncated?: boolean;
};

export interface BuildPartnerProjectionRowsParams {
  ym: string;
  pDocs: any[];
  rDocs: any[];
  items: RewardItem[];
  approvedAdjustments: any[];
  table: unknown;
  isTruncated: boolean;
}

export async function buildPartnerProjectionRows(
  params: BuildPartnerProjectionRowsParams
): Promise<PartnerProjection[]> {
  const { ym, pDocs, rDocs, items, approvedAdjustments, table, isTruncated } = params;

  const partnerDocs = new Map<string, any>();
  for (const d of pDocs || []) {
    const data = d.data() || {}, pid = data.code || data.partnerId || d.id.replace(`${ym}_`, "");
    partnerDocs.set(pid, data);
    if (data.code) partnerDocs.set(data.code, data);
    if (data.partnerId) partnerDocs.set(data.partnerId, data);
  }

  const rRaw = (rDocs || []).map((doc: any) => ({ ...doc.data(), code: doc.data()?.code || doc.id }));
  const nameMap = await resolveOwnerNameMap(rRaw).catch(() => new Map<string, string>());
  const rMap = new Map<string, any>();
  for (const d of rRaw) rMap.set(d.code, { ...d, ownerName: nameMap.get(d.code) || d.ownerName || d.label || "파트너" });

  const allCodes = new Set<string>([
    ...Array.from(rMap.keys()),
    ...(pDocs || []).map((d: any) => {
      const data = d.data() || {};
      return data.code || data.partnerId || d.id.replace(`${ym}_`, "");
    }).filter(Boolean),
    ...items.map((it) => it.partnerCode),
    ...approvedAdjustments.map((a: any) => a.partnerCode).filter(Boolean),
  ]);
  const sortedCodes = Array.from(allCodes).filter(Boolean).sort((a, b) => a.localeCompare(b));

  const allPartners: PartnerProjection[] = [];
  const seenCodes = new Set<string>();

  for (const code of sortedCodes) {
    const pDoc = partnerDocs.get(code);
    const r = rMap.get(code) || {};
    const myItems = items.filter((it) => it.partnerCode === code);
    const lostStageCount = myItems.filter((it) => it.leadStage === "lost").length;
    const isConfirmed = Boolean(pDoc && (pDoc.status === "confirmed" || pDoc.status === "paid" || pDoc.confirmedAt || pDoc.snapshot || pDoc.grossAmount !== undefined || pDoc.estimated !== undefined));
    const docName = (pDoc?.name && !pDoc.name.includes("*")) ? pDoc.name : undefined;
    const finalName = pDoc?.snapshot?.partnerName || docName || r.ownerName || pDoc?.name || "파트너";

    if (isConfirmed) {
      const s = pDoc.snapshot || {};
      const gross = s.grossAmount ?? pDoc.grossAmount ?? pDoc.estimated ?? 0;
      const withholding = s.withholding ?? (s.incomeTax != null ? (s.incomeTax + (s.localIncomeTax ?? 0)) : (pDoc.withholdingTax ?? computeWithholding(gross).total));
      const net = s.netPayout ?? pDoc.netAmount ?? pDoc.hqAmount ?? (gross - withholding);
      const contracts = s.contracts ?? pDoc.contracts ?? pDoc.contractsCount ?? 0;
      const referrals = s.referrals ?? pDoc.referrals ?? 0;
      const cAt = pDoc.confirmedAt?.toDate ? pDoc.confirmedAt.toDate().toISOString() : (pDoc.confirmedAt ? String(pDoc.confirmedAt) : null);
      const pAt = pDoc.paidAt?.toDate ? pDoc.paidAt.toDate().toISOString() : (pDoc.paidAt ? String(pDoc.paidAt) : null);

      const finalCode = s.code || pDoc?.code || r.code || code;
      if (seenCodes.has(finalCode)) continue;
      seenCodes.add(finalCode);
      allPartners.push({
        partnerCode: finalCode, name: finalName, branchId: s.branchId || pDoc.branchId || r.branchId || null,
        status: pDoc.status === "paid" ? "paid" : "confirmed", contracts, referrals, gross, withholding, net,
        usageCount: s.usageCount ?? pDoc.usageCount ?? (contracts + referrals),
        items: (s.items || []).map((it: any) => ({
          consultationId: it.consultationId, track: it.track, mode: it.mode, amount: it.amount ?? it.unitPrice ?? 0,
          contractNoLast4: it.contractNoLast4, contractDate: it.contractDate,
        })),
        source: "snapshot", truncated: isTruncated, cowaySellerCode: r.cowaySellerCode || pDoc.cowaySellerCode || "",
        confirmedAt: cAt, paidAt: pAt, lostStageCount, bankName: s.bankName || pDoc.bankName, accountNumber: s.accountNumber || pDoc.accountNumber,
      });
    } else {
      const myAdjustments = approvedAdjustments.filter((a: any) => a.partnerCode === code);
      let pt: any;
      try {
        pt = computePartnerTotals(myItems, table)[0];
      } catch {
        pt = undefined;
      }
      const adjSum = myAdjustments.reduce((sum: number, a: any) => sum + (Number(a.amount) || 0), 0);
      const gross = Math.max(0, (pt?.grossAmount ?? 0) + adjSum);
      const withh = computeWithholding(gross);
      const contracts = pt?.contracts ?? 0, referrals = pt?.referrals ?? 0;

      const computedItems: ProjectionItem[] = myItems.map((it) => {
        const isCat = it.pricingMode === "product_category" && typeof it.pricingAmount === "number";
        return {
          consultationId: it.consultationId,
          track: it.track,
          mode: isCat ? "product_category" : (it.pricingMode || "tier"),
          amount: isCat ? (it.pricingAmount ?? 0) : (it.track === "contract" ? (pt?.contractUnitPrice ?? 0) : (pt?.referralUnitPrice ?? 0)),
          contractNoLast4: it.contractNoLast4,
          contractDate: it.contractDate,
        };
      });

      const finalDraftCode = pDoc?.code || r.code || code;
      if (seenCodes.has(finalDraftCode)) continue;
      seenCodes.add(finalDraftCode);
      allPartners.push({
        partnerCode: finalDraftCode, name: finalName, branchId: r.branchId || pDoc?.branchId || null,
        status: "draft", contracts, referrals, gross, withholding: withh.total, net: gross - withh.total,
        items: computedItems, source: "computed", truncated: isTruncated,
        cowaySellerCode: r.cowaySellerCode || pDoc?.cowaySellerCode || "", confirmedAt: null, paidAt: null, lostStageCount,
      });
    }
  }

  return allPartners;
}
