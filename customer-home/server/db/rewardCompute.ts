import { computeCommission } from "./partnerSettings.js";
import { computeWithholding } from "../../shared/withholding.js";

export type RewardItem = {
  consultationId: string;
  partnerCode: string;
  track: "contract" | "referral";
  status: "approved" | "confirmed" | "paid";
  contractNoLast4: string;
  contractDate: string;
  leadStage: string | null;
  pricingMode?: string;
  pricingAmount?: number;
  rewardAmount?: number;
};

export function toRewardItem(id: string, d: any): RewardItem | null {
  if (!d || typeof d !== "object") return null;
  const status = d.rewardStatus;
  if (status !== "approved" && status !== "confirmed" && status !== "paid") return null;
  if (!d.referralCode || typeof d.referralCode !== "string") return null;
  const track = d.rewardTrack;
  if (track !== "contract" && track !== "referral") return null;

  const rawContractNo = typeof d.rewardContractNo === "string" ? d.rewardContractNo : "";
  const contractNoLast4 = rawContractNo ? rawContractNo.slice(-4) : "";
  const rawMode = typeof d.rewardPricingMode === "string" ? d.rewardPricingMode : undefined;
  const pricingMode = rawMode === "product_category" || rawMode === "tier" ? rawMode : undefined;
  const snapshotAmount =
    rawMode === "product_category" && d.rewardPricingSnapshot && typeof d.rewardPricingSnapshot.amount === "number"
      ? d.rewardPricingSnapshot.amount
      : undefined;
  const rewardAmount = typeof d.rewardAmount === "number" ? d.rewardAmount : snapshotAmount;

  return {
    consultationId: id,
    partnerCode: d.referralCode,
    track,
    status,
    contractNoLast4,
    contractDate: typeof d.rewardContractDate === "string" ? d.rewardContractDate : "",
    leadStage: typeof d.leadStage === "string" ? d.leadStage : null,
    ...(pricingMode ? { pricingMode } : {}),
    ...(typeof snapshotAmount === "number" ? { pricingAmount: snapshotAmount } : {}),
    ...(typeof rewardAmount === "number" ? { rewardAmount } : {}),
  };
}

export type PartnerTotals = {
  partnerCode: string;
  contracts: number;
  referrals: number;
  contractUnitPrice: number;
  referralUnitPrice: number;
  grossAmount: number;
  withholding: number;
  netAmount: number;
  items: RewardItem[];
  tierContracts?: number;
  tierReferrals?: number;
};

export function computePartnerTotals(items: RewardItem[], table: unknown): PartnerTotals[] {
  const groups = new Map<string, RewardItem[]>();
  for (const item of items) {
    const list = groups.get(item.partnerCode) || [];
    list.push(item);
    groups.set(item.partnerCode, list);
  }

  const results: PartnerTotals[] = [];
  const sortedCodes = Array.from(groups.keys()).sort((a, b) => a.localeCompare(b));

  for (const partnerCode of sortedCodes) {
    const partnerItems = groups.get(partnerCode) || [];
    const fixedItems = partnerItems.filter(
      (it) => it.pricingMode === "product_category" && typeof it.pricingAmount === "number"
    );
    const tierItems = partnerItems.filter(
      (it) => !(it.pricingMode === "product_category" && typeof it.pricingAmount === "number")
    );

    const tierContracts = tierItems.filter((it) => it.track === "contract").length;
    const tierReferrals = tierItems.filter((it) => it.track === "referral").length;
    const totalContracts = partnerItems.filter((it) => it.track === "contract").length;
    const totalReferrals = partnerItems.filter((it) => it.track === "referral").length;

    const breakdown = computeCommission(table, { contracts: tierContracts, referrals: tierReferrals });
    const fixedGross = fixedItems.reduce((sum, it) => sum + (it.pricingAmount ?? 0), 0);
    const grossAmount = fixedGross + breakdown.grossAmount;
    const withholding = computeWithholding(grossAmount).total;
    const netAmount = grossAmount - withholding;

    results.push({
      partnerCode,
      contracts: totalContracts,
      referrals: totalReferrals,
      contractUnitPrice: breakdown.contractPerUnit,
      referralUnitPrice: breakdown.referralPerUnit,
      grossAmount,
      withholding,
      netAmount,
      items: partnerItems,
      tierContracts,
      tierReferrals,
    });
  }

  return results;
}

export function summarizeMonth(totals: PartnerTotals[]): {
  totalPartners: number;
  totalContracts: number;
  totalReferrals: number;
  grossAmount: number;
  withholdingTax: number;
  netAmount: number;
  partnerCodes: string[];
} {
  return {
    totalPartners: totals.length,
    totalContracts: totals.reduce((sum, t) => sum + t.contracts, 0),
    totalReferrals: totals.reduce((sum, t) => sum + t.referrals, 0),
    grossAmount: totals.reduce((sum, t) => sum + t.grossAmount, 0),
    withholdingTax: totals.reduce((sum, t) => sum + t.withholding, 0),
    netAmount: totals.reduce((sum, t) => sum + t.netAmount, 0),
    partnerCodes: totals.map((t) => t.partnerCode),
  };
}
