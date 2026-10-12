export const SOURCE_ALIASES: Record<string, readonly string[]> = {
  partner: ["partner", "partner_application"],
};

export function sourceMatches(channel: string | null, wanted?: string): boolean {
  if (!channel || !wanted) return false;
  const aliases = SOURCE_ALIASES[wanted];
  if (aliases) return aliases.includes(channel);
  return channel === wanted;
}

export function partnerLeadFields(data: Record<string, any>): Record<string, any> {
  const nextFollowUp = data?.nextFollowUpAt;
  let nextFollowUpAt: string | null = null;
  if (nextFollowUp) {
    if (typeof nextFollowUp.toDate === "function") {
      nextFollowUpAt = nextFollowUp.toDate().toISOString();
    } else if (nextFollowUp instanceof Date) {
      nextFollowUpAt = nextFollowUp.toISOString();
    } else if (typeof nextFollowUp === "string" && !isNaN(Date.parse(nextFollowUp))) {
      nextFollowUpAt = new Date(nextFollowUp).toISOString();
    }
  }

  return {
    priority: typeof data?.priority === "string" ? data.priority : "normal",
    resultType: (data?.resultType as string | null) ?? null,
    preferredContactMethod: typeof data?.preferredContactMethod === "string" ? data.preferredContactMethod : "전화",
    partnerApprovalStatus: (data?.partnerApprovalStatus as string) ?? "pending",
    issuedReferralCode: (data?.issuedReferralCode as string | null) ?? null,
    utmSource: (data?.utmSource as string | null) ?? null,
    utmMedium: (data?.utmMedium as string | null) ?? null,
    utmCampaign: (data?.utmCampaign as string | null) ?? null,
    noResponseCount: typeof data?.noResponseCount === "number" ? data.noResponseCount : 0,
    nextFollowUpAt,
    duplicateCount: 1, // ponytail: 목록 단위 중복 계산 없음, 필요하면 partnerLeads.processLeadDocs 방식으로
  };
}
