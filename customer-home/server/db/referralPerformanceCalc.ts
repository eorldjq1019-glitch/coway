import { firestore } from "../_core/firestore.js";
import { consultationDoc } from "./collections.js";
import { cachedRead } from "./readCache.js";
import { listReferralCodes, listReferralUsages } from "./partnerReferrals.js";
import { resolveOwnerNames } from "./referralOwnerName.js";
import { partnerGetSetting } from "./partnerSettings.js";
import { captureServerError } from "../_core/monitoring.js";
import { monthKeyKst } from "../../shared/kst.js";
import { LEAD_STAGE_LABELS, type LeadStage } from "../../shared/leadStage.js";
import { maskName } from "../../shared/pii.js";
import { ROLE_RANK } from "../../shared/roles.js";
import type { BranchScope } from "../../shared/branchScope.js";
import { toCommissionCategory } from "../../shared/commissionCategory.js";
import { isWonStage } from "../../shared/leadOutcome.js";

export interface CommissionSettings { perUnitKrw?: number | null; byCategory?: Record<string, number>; }
export interface CatalogProductItem { id: string; name?: string; category?: string; }
export interface UsageProductSummary { name: string; category: string; unitPrice: number | null; }
export interface UsagePerformanceResult { products: UsageProductSummary[]; amount: number | null; missingPrice: boolean; }
export interface DisplayUsage { id?: string; customerName: string; products: UsageProductSummary[]; amount: number | null; stage: string; createdAt?: Date | string | null; }
export interface ReferralPerformanceItem {
  code: string; label: string; ownerName: string | null; enabled: boolean; usageCount: number;
  monthKey: string; expectedThisMonth: number; confirmedThisMonth: number; contractCount: number; installedCount?: number;
  lastUsageAt: Date | string | null; missingPriceCount: number; usages: DisplayUsage[]; createdAt: Date | string | null;
}

export function unitPriceFor(category: string | undefined | null, commission: CommissionSettings | null | undefined): number | null {
  if (!commission) return null;
  if (category && commission.byCategory && typeof commission.byCategory[category] === "number") return commission.byCategory[category];
  const mapped = category ? toCommissionCategory(category) : "";
  if (mapped && commission.byCategory && typeof commission.byCategory[mapped] === "number") return commission.byCategory[mapped];
  if (typeof commission.perUnitKrw === "number") return commission.perUnitKrw;
  return null;
}

export function calcUsagePerformance(productIds: string[] | undefined | null, catalogMap: Map<string, CatalogProductItem>, commission: CommissionSettings | null | undefined): UsagePerformanceResult {
  const ids = Array.isArray(productIds) ? productIds : [];
  if (ids.length === 0) return { products: [], amount: 0, missingPrice: false };
  const products: UsageProductSummary[] = [];
  let sum = 0, missing = false;
  for (const id of ids) {
    const item = catalogMap.get(id);
    if (!item) { products.push({ name: id, category: "", unitPrice: null }); missing = true; continue; }
    const unitPrice = unitPriceFor(item.category, commission);
    products.push({ name: item.name || id, category: item.category || "", unitPrice });
    if (unitPrice === null) missing = true; else sum += unitPrice;
  }
  return { products, amount: missing ? null : sum, missingPrice: missing };
}

export async function fetchConsultationStages(consultationIds: string[]): Promise<Map<string, string>> {
  const unique = Array.from(new Set(consultationIds.filter(Boolean))).sort().slice(0, 300);
  if (unique.length === 0) return new Map();
  return cachedRead(`referralConsultationStages:${unique.join(",")}`, 60_000, async () => {
    const refs = unique.map((id) => consultationDoc(id)), snaps = await firestore.getAll(...refs);
    const map = new Map<string, string>();
    for (const snap of snaps) {
      if (snap?.exists) {
        const data = snap.data() as Record<string, any> | undefined;
        if (data?.leadStage) map.set(snap.id, String(data.leadStage));
      }
    }
    return map;
  });
}

export async function fetchProductSummaries(productIds: string[]): Promise<Map<string, CatalogProductItem>> {
  const unique = Array.from(new Set(productIds.filter(Boolean))).sort().slice(0, 300);
  if (unique.length === 0) return new Map();
  return cachedRead(`referralProducts:${unique.join(",")}`, 60_000, async () => {
    const refs = unique.map((id) => firestore.collection("products").doc(id));
    const snaps = await firestore.getAll(...refs);
    const map = new Map<string, CatalogProductItem>();
    for (const snap of snaps) {
      if (snap?.exists) {
        const data = snap.data() as Record<string, any> | undefined;
        map.set(snap.id, {
          id: snap.id,
          name: typeof data?.name === "string" ? data.name : undefined,
          category: typeof data?.category === "string" ? data.category : undefined,
        });
      }
    }
    return map;
  });
}

export function aggregateReferralPerformanceForCode(params: {
  code: string; label?: string; ownerName?: string | null; enabled?: boolean; createdAt?: Date | string | null;
  usages: Array<{ id?: string; referralCode?: string; consultationId?: string; customerName?: string; productIds?: string[]; createdAt?: Date | string | null }>;
  catalogMap: Map<string, CatalogProductItem>; commission: CommissionSettings | null | undefined; stageMap: Map<string, string>; userRole?: string; now?: Date | string;
}): ReferralPerformanceItem {
  const { code, label = code, ownerName = null, enabled = true, createdAt = null, usages, catalogMap, commission, stageMap, userRole = "agent", now = new Date() } = params;
  const currentMonthKey = monthKeyKst(now);
  const sorted = usages.slice().sort((a, b) => (b.createdAt ? new Date(b.createdAt as any).getTime() : 0) - (a.createdAt ? new Date(a.createdAt as any).getTime() : 0));
  const isAgent = (ROLE_RANK[userRole] ?? 0) < ROLE_RANK.manager;
  let expectedThisMonth = 0, confirmedThisMonth = 0, contractCount = 0, missingPriceCount = 0;

  for (const u of sorted) {
    const stage = (u.consultationId && stageMap.get(u.consultationId)) || "new", isContracted = isWonStage(stage);
    if (isContracted) contractCount += 1;
    const calc = calcUsagePerformance(u.productIds, catalogMap, commission);
    const uMonth = u.createdAt ? monthKeyKst(u.createdAt) : "";
    if (uMonth === currentMonthKey) {
      if (calc.missingPrice) missingPriceCount += 1;
      else if (typeof calc.amount === "number") {
        expectedThisMonth += calc.amount;
        if (isContracted) confirmedThisMonth += calc.amount;
      }
    }
  }

  const recentList: DisplayUsage[] = sorted.slice(0, 10).map((u) => {
    const stage = (u.consultationId && stageMap.get(u.consultationId)) || "new";
    const stageLabel = LEAD_STAGE_LABELS[stage as LeadStage] ?? stage ?? "신규 접수";
    const calc = calcUsagePerformance(u.productIds, catalogMap, commission);
    const rawName = u.customerName || "고객";
    return { id: u.id, customerName: isAgent ? maskName(rawName) : rawName, products: calc.products, amount: calc.amount, stage: stageLabel, createdAt: u.createdAt ?? null };
  });

  return {
    code, label, ownerName, enabled, usageCount: sorted.length, monthKey: currentMonthKey,
    expectedThisMonth, confirmedThisMonth, contractCount, installedCount: contractCount, lastUsageAt: sorted[0]?.createdAt ?? null,
    missingPriceCount, usages: recentList, createdAt,
  };
}

export async function getReferralPerformanceData(opts: {
  branchScope: BranchScope;
  userRole?: string;
  code?: string;
}): Promise<ReferralPerformanceItem[]> {
  const branchIds = opts.branchScope.kind === "all" ? undefined : opts.branchScope.ids;
  const [rawCodes, usages] = await Promise.all([listReferralCodes(branchIds), listReferralUsages(opts.code)]);
  const codes = await resolveOwnerNames(rawCodes);
  const usagesByCode = new Map<string, typeof usages>();
  for (const u of usages) {
    const list = usagesByCode.get(u.referralCode) ?? [];
    list.push(u);
    usagesByCode.set(u.referralCode, list);
  }
  const targetCodes = opts.code ? codes.filter((c) => c.code === opts.code) : codes;
  const codeLookup = new Map(codes.map((c) => [c.code, c]));
  const allKeys = opts.branchScope.kind === "all"
    ? Array.from(new Set([...targetCodes.map((c) => c.code), ...(opts.code ? [opts.code] : Array.from(usagesByCode.keys()))]))
    : targetCodes.map((c) => c.code);

  const sixMonthsAgo = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000);
  const recentConsultationIds = usages
    .filter((u) => u.createdAt && new Date(u.createdAt as any) >= sixMonthsAgo && u.consultationId)
    .map((u) => u.consultationId as string);

  const targetProductIds = allKeys.flatMap((k) => (usagesByCode.get(k) ?? []).flatMap((u) => u.productIds ?? []));

  const [stageMap, commissionRaw, catalogMap] = await Promise.all([
    fetchConsultationStages(recentConsultationIds),
    partnerGetSetting("commission").catch(() => ""),
    fetchProductSummaries(targetProductIds),
  ]);
  let commission: CommissionSettings | null = null;
  if (commissionRaw) {
    try {
      commission = JSON.parse(commissionRaw);
    } catch (e) {
      captureServerError(e, { stage: "referralPerformanceCalc.commission" });
    }
  }

  return allKeys.map((codeKey) => {
    const meta = codeLookup.get(codeKey);
    return aggregateReferralPerformanceForCode({
      code: codeKey, label: meta?.label ?? codeKey, ownerName: meta?.ownerName ?? null, enabled: meta?.enabled ?? true,
      createdAt: meta?.createdAt ?? null, usages: usagesByCode.get(codeKey) ?? [], catalogMap, commission, stageMap, userRole: opts.userRole,
    });
  }).sort((a, b) => b.usageCount - a.usageCount || b.expectedThisMonth - a.expectedThisMonth);
}
