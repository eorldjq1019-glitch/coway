import { firestore } from "../_core/firestore.js";
import { captureServerError } from "../_core/monitoring.js";
import * as partnerSettings from "./partnerSettings.js";
import { type RewardItem } from "./rewardCompute.js";
import { collectRewardItems } from "./rewardSettlement.js";
import { listApprovedAdjustmentsForMonth } from "./rewardAdjustments.js";
import { getMonthlySettlement } from "./partnerSettlements.js";
import {
  buildPartnerProjectionRows,
  type ProjectionItem,
  type PartnerProjection,
  type MonthProjectionResult,
} from "./settlementProjectionRows.js";

export type { ProjectionItem, PartnerProjection, MonthProjectionResult };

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

    allPartners = await buildPartnerProjectionRows({
      ym,
      pDocs: pSnap.docs || [],
      rDocs: rSnap.docs || [],
      items,
      approvedAdjustments,
      table,
      isTruncated,
    });

    cache.set(ym, { time: now, data: allPartners, monthStatus, isTruncated, tableKey });
  }

  let filtered = options?.partnerCode ? allPartners.filter((p) => p.partnerCode === options.partnerCode) : allPartners;
  const bIds = options?.branchIds ?? (options?.branchId ? [options.branchId] : undefined);
  if (bIds && bIds.length > 0) filtered = filtered.filter((p) => p.branchId && bIds.includes(p.branchId));
  const result = filtered.slice() as MonthProjectionResult;
  result.status = monthStatus; result.monthStatus = monthStatus; result.truncated = isTruncated;
  return result;
}
