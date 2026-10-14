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

  return {
    consultationId: id,
    partnerCode: d.referralCode,
    track,
    status,
    contractNoLast4,
    contractDate: typeof d.rewardContractDate === "string" ? d.rewardContractDate : "",
    leadStage: typeof d.leadStage === "string" ? d.leadStage : null,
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
    const contracts = partnerItems.filter((it) => it.track === "contract").length;
    const referrals = partnerItems.filter((it) => it.track === "referral").length;

    const breakdown = computeCommission(table, { contracts, referrals });
    const withholding = computeWithholding(breakdown.grossAmount).total;
    const netAmount = breakdown.grossAmount - withholding;

    results.push({
      partnerCode,
      contracts,
      referrals,
      contractUnitPrice: breakdown.contractPerUnit,
      referralUnitPrice: breakdown.referralPerUnit,
      grossAmount: breakdown.grossAmount,
      withholding,
      netAmount,
      items: partnerItems,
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
