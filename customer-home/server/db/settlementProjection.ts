import { firestore } from "../_core/firestore.js";
import { captureServerError } from "../_core/monitoring.js";
import * as partnerSettings from "./partnerSettings.js";
import { computePartnerTotals, type RewardItem } from "./rewardCompute.js";
import { collectRewardItems } from "./rewardSettlement.js";
import { listApprovedAdjustmentsForMonth } from "./rewardAdjustments.js";
import { computeWithholding } from "../../shared/withholding.js";
import { resolveOwnerNameMap } from "./referralOwnerName.js";
import { getMonthlySettlement } from "./partnerSettlements.js";

export interface ProjectionItem { consultationId: string; track: "contract" | "referral"; mode?: string; amount: number; contractNoLast4?: string; contractDate?: string; }
export interface PartnerProjection {
  partnerCode: string; name: string; branchId: string | null; status: "draft" | "confirmed" | "paid";
  contracts: number; referrals: number; gross: number; withholding: number; net: number;
  items: ProjectionItem[]; source: "snapshot" | "computed"; truncated?: boolean;
  cowaySellerCode?: string; confirmedAt?: string | null; paidAt?: string | null;
  lostStageCount?: number; bankName?: string; accountNumber?: string; usageCount?: number;
}
export type MonthProjectionResult = PartnerProjection[] & { status: string; monthStatus: string; truncated?: boolean; };

const cache = new Map<string, { time: number; data: PartnerProjection[]; monthStatus: string; isTruncated: boolean; tableKey: string }>();

export function clearProjectionCache(): void { cache.clear(); }

async function fetchCommissionTable(): Promise<unknown> {
  try {
    const raw = await (partnerSettings as any).getCommissionTiers?.();
    if (raw && Array.isArray(raw) && raw.length > 0) return raw;
  } catch (err) { void captureServerError(err, { stage: "settlementProjection.fetchCommissionTable" }); }
  try { return typeof (partnerSettings as any).getCommissionTable === "function" ? await (partnerSettings as any).getCommissionTable() : null; } catch { return null; }
}

export async function getMonthProjection(
  ym: string,
  options?: { partnerCode?: string; branchIds?: string[]; branchId?: string; bypassCache?: boolean; usages?: any[] }
): Promise<MonthProjectionResult> {
  const now = Date.now();
  const table = await fetchCommissionTable();
  const tableKey = JSON.stringify(table);

  const cached = (!options?.bypassCache && !options?.usages) ? cache.get(ym) : undefined;
  let allPartners: PartnerProjection[];
  let monthStatus = "open";
  let isTruncated = false;

  if (cached && now - cached.time < 5000 && cached.tableKey === tableKey) {
    allPartners = cached.data;
    monthStatus = cached.monthStatus;
    isTruncated = cached.isTruncated;
  } else {
    const rCol = firestore.collection("referralCodes") as any;
    const rQuery = typeof rCol?.limit === "function" ? rCol.limit(2000) : rCol;
    const rPromise = typeof rQuery?.get === "function" ? rQuery.get().catch(() => ({ docs: [] })) : Promise.resolve({ docs: [] });
    const [pSnap, rSnap, rawItems, approvedAdjustments, monthly] = await Promise.all([
      firestore.collection("partnerSettlements").where("yearMonth", "==", ym).limit(2000).get().catch(() => ({ docs: [] })),
      rPromise,
      collectRewardItems(ym).catch(() => [] as RewardItem[]),
      listApprovedAdjustmentsForMonth(ym).catch(() => [] as any[]),
      getMonthlySettlement(ym).catch(() => null),
    ]);

    let items = rawItems;
    if (items.length === 0) {
      if (options?.usages || !options?.partnerCode) {
        try {
          const { listReferralUsages } = await import("./partnerReferrals.js");
          const { isWonLead } = await import("./partnerSettlements.js");
          const { monthKeyKst } = await import("../../shared/kst.js");
          const usages = options?.usages ?? ((await listReferralUsages().catch(() => [])) || []);
          const mUsages = usages.filter((u: any) => u.createdAt && monthKeyKst(u.createdAt) === ym);
          if (mUsages.length > 0) {
            const earliest = new Map<string, any>();
            for (const u of mUsages) {
              if (!u.consultationId) continue;
              const prev = earliest.get(u.consultationId);
              if (!prev || (u.createdAt && prev.createdAt && new Date(u.createdAt).getTime() < new Date(prev.createdAt).getTime())) earliest.set(u.consultationId, u);
            }
            const cMap = new Map<string, any>();
            await Promise.all(Array.from(new Set(mUsages.map((u: any) => u.consultationId).filter(Boolean))).map(async (cid) => {
              const snap = await firestore.collection("consultationRequests").doc(cid).get();
              if (snap?.exists) cMap.set(cid, snap.data());
            }));
            items = mUsages.filter((u: any) => u.consultationId && earliest.get(u.consultationId)?.id === u.id && isWonLead(cMap.get(u.consultationId))).map((u: any) => ({
              id: u.consultationId, consultationId: u.consultationId, partnerCode: u.referralCode, track: "contract" as const, status: "approved" as const, pricingMode: "tier", contractNoLast4: "", contractDate: "", leadStage: "won",
            }));
          }
        } catch (e) {
          if ((e as any)?.message?.includes("REJECTED")) throw e;
        }
      }
      if (items.length === 0 && options?.partnerCode) {
        try {
          const snap = await firestore.collection("consultationRequests").where("referralCode", "==", options.partnerCode).limit(500).get();
          items = (snap.docs || []).map((d: any) => {
            const data = d.data();
            if (data?.rewardStatus !== "approved" && data?.rewardStatus !== "confirmed" && data?.rewardStatus !== "paid") return null;
            if (data?.rewardTrack !== "contract" && data?.rewardTrack !== "referral") return null;
            return { id: d.id, consultationId: d.id, partnerCode: data.referralCode || options.partnerCode!, track: data.rewardTrack, status: data.rewardStatus, pricingMode: data.rewardPricingMode || "tier", contractNoLast4: "", contractDate: "", leadStage: data.leadStage ?? "won" };
          }).filter(Boolean) as unknown as RewardItem[];
        } catch (err) { void captureServerError(err, { stage: "settlementProjection.partnerFallback" }); }
      }
    }

    monthStatus = monthly?.status || "open";
    isTruncated = Boolean((items as any)?.truncated || (approvedAdjustments as any)?.truncated);

    const partnerDocs = new Map<string, any>();
    for (const d of pSnap.docs || []) {
      const data = d.data() || {}, pid = data.code || data.partnerId || d.id.replace(`${ym}_`, "");
      partnerDocs.set(pid, data);
      if (data.code) partnerDocs.set(data.code, data);
      if (data.partnerId) partnerDocs.set(data.partnerId, data);
    }

    const rRaw = (rSnap.docs || []).map((doc: any) => ({ ...doc.data(), code: doc.data()?.code || doc.id }));
    const nameMap = await resolveOwnerNameMap(rRaw).catch(() => new Map<string, string>());
    const rMap = new Map<string, any>();
    for (const d of rRaw) rMap.set(d.code, { ...d, ownerName: nameMap.get(d.code) || d.ownerName || d.label || "파트너" });

    const allCodes = new Set<string>([
      ...Array.from(rMap.keys()),
      ...(pSnap.docs || []).map((d: any) => {
        const data = d.data() || {};
        return data.code || data.partnerId || d.id.replace(`${ym}_`, "");
      }).filter(Boolean),
      ...items.map((it) => it.partnerCode),
      ...approvedAdjustments.map((a: any) => a.partnerCode).filter(Boolean),
    ]);
    const sortedCodes = Array.from(allCodes).filter(Boolean).sort((a, b) => a.localeCompare(b));

    allPartners = [];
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
          return { consultationId: it.consultationId, track: it.track, mode: isCat ? "product_category" : (it.pricingMode || "tier"), amount: isCat ? (it.pricingAmount ?? 0) : (it.track === "contract" ? (pt?.contractUnitPrice ?? 0) : (pt?.referralUnitPrice ?? 0)), contractNoLast4: it.contractNoLast4, contractDate: it.contractDate };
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

    cache.set(ym, { time: now, data: allPartners, monthStatus, isTruncated, tableKey });
  }

  let filtered = options?.partnerCode ? allPartners.filter((p) => p.partnerCode === options.partnerCode) : allPartners;
  const bIds = options?.branchIds ?? (options?.branchId ? [options.branchId] : undefined);
  if (bIds && bIds.length > 0) filtered = filtered.filter((p) => p.branchId && bIds.includes(p.branchId));
  const result = filtered.slice() as MonthProjectionResult;
  result.status = monthStatus; result.monthStatus = monthStatus; result.truncated = isTruncated;
  return result;
}
