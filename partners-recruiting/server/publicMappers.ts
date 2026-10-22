export type PublicSubmitResult =
  | {
      isExisting: false;
      id: string;
      createdAt: Date | string;
      completionToken: string;
      customerToken: string;
    }
  | {
      isExisting: true;
      createdAt: Date | string;
    };

export function toPublicSubmitResult(created: {
  id: string;
  createdAt?: Date | string;
  completionToken?: string;
  customerToken?: string;
  isExisting?: boolean;
  [key: string]: unknown;
}): PublicSubmitResult {
  if (created.isExisting) {
    return {
      isExisting: true,
      createdAt: created.createdAt ?? new Date(),
    };
  }
  return {
    isExisting: false,
    id: created.id,
    createdAt: created.createdAt ?? new Date(),
    completionToken: created.completionToken ?? "",
    customerToken: created.customerToken ?? "",
  };
}

export interface PublicCampaign {
  slug: string;
  headline: string;
  subheadline: string | null;
  referralCode: string | null;
  utmCampaign: string | null;
}

export function toPublicCampaign(campaign: {
  slug?: string;
  headline?: string;
  subheadline?: string | null;
  referralCode?: string | null;
  utmCampaign?: string | null;
  [key: string]: unknown;
} | null | undefined): PublicCampaign | null {
  if (!campaign) return null;
  return {
    slug: String(campaign.slug ?? ""),
    headline: String(campaign.headline ?? ""),
    subheadline: campaign.subheadline ?? null,
    referralCode: campaign.referralCode ?? null,
    utmCampaign: campaign.utmCampaign ?? null,
  };
}

export function clampPublicContent<T>(items: T[], max = 100): T[] {
  return items.slice(0, max);
}
