export interface PartnerPortalInboxItem {
  id?: string;
  maskedName: string;
  createdAt: string | Date;
  status: string;
  maskedPhone?: string;
}

export interface PartnerPortalSummaryStats {
  visitors: number;
  leads: number;
  contracts: number;
  commissionTotal: number;
  pendingCommission: number;
}

export interface PartnerPortalMonthlySettlement {
  month: string;
  contracts: number;
  grossAmount: number;
  withholdingTax: number;
  netAmount: number;
  status: "paid" | "scheduled" | "review";
}

export interface PartnerPortalSummary {
  partnerId: string;
  code: string;
  branchId: string;
  stats: PartnerPortalSummaryStats;
  monthlySettlements: PartnerPortalMonthlySettlement[];
}
