export type PartnerStage = "applying" | "approved" | "rejected";

export const PARTNER_STAGE_LABELS: Record<PartnerStage, string> = {
  applying: "지원 중",
  approved: "승인 완료",
  rejected: "보류·탈락",
};

export const PARTNER_LEAD_STATUS_LABELS: Record<string, string> = {
  new: "신규 지원",
  contacted: "연락 완료",
  qualified: "면접·안내 진행",
  closed: "종료(보류·탈락)",
  archived: "보관",
};

export function partnerLeadStatusLabel(status?: string | null): string {
  if (!status) return "";
  return PARTNER_LEAD_STATUS_LABELS[status] ?? status;
}

export function partnerStageOf(lead: {
  status?: string | null;
  partnerApprovalStatus?: string | null;
  resultType?: string | null;
}): PartnerStage {
  // ① 승인(approved) → 승인 완료
  if (lead.partnerApprovalStatus === "approved") {
    return "approved";
  }

  // ② 거절 조건 전부 또는 resultType ∈ {보류, 관심 없음} 또는 승인 아닌 status "closed" → 보류·탈락
  if (
    lead.partnerApprovalStatus === "rejected" ||
    lead.status === "rejected" ||
    lead.status === "cancelled" ||
    (lead.status === "closed" && lead.partnerApprovalStatus !== "approved") ||
    lead.resultType === "보류" ||
    lead.resultType === "관심 없음"
  ) {
    return "rejected";
  }

  // ③ 나머지 → 지원 중 ("applying")
  return "applying";
}
