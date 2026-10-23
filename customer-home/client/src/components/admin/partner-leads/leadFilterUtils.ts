export const statuses = {
  new: "신규",
  contacted: "연락 완료",
  qualified: "상담 진행",
  closed: "완료",
  archived: "보관",
  scheduled: "예약됨",
  completed: "완료",
  cancelled: "취소",
  agent_pending_confirmation: "대리 접수 확인 대기",
} as const;

export function getStatusLabel(status?: string | null): string {
  if (!status) return "기타";
  return (statuses as Record<string, string>)[status] ?? "기타";
}

export const priorities = {
  low: "낮음",
  normal: "보통",
  high: "높음",
  urgent: "긴급",
} as const;

export type LeadFilterInput = {
  name: string;
  phone: string;
  status: string;
  priority: string;
  partnerApprovalStatus?: string | null;
  assigneeName?: string | null;
  referralCode?: string | null;
  issuedReferralCode?: string | null;
  createdAt?: unknown;
};

export type PartnerStage = "new" | "approved" | "rejected";

export function partnerStageOf(lead: {
  status?: string | null;
  partnerApprovalStatus?: string | null;
  resultType?: string | null;
}): PartnerStage {
  // ① 승인(approved) → 승인 완료
  if (lead.partnerApprovalStatus === "approved") {
    return "approved";
  }

  // ② 거절 조건 전부 또는 resultType ∈ {보류, 관심 없음} → 보류·탈락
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

  // ③ 나머지 → 지원 중 ("new")
  return "new";
}

export function filterLeads<T extends LeadFilterInput>(
  leads: T[],
  query: string,
  status: string,
  priority: string
): T[] {
  const normalizedQuery = query.trim().toLowerCase();
  return leads.filter((lead) => {
    const matchesQuery =
      !normalizedQuery ||
      [lead.name, lead.phone, lead.assigneeName, lead.referralCode, lead.issuedReferralCode]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(normalizedQuery);
    const matchesStatus =
      status === "all" ||
      (status === "approved" || status === "rejected"
        ? lead.partnerApprovalStatus === status
        : lead.status === status);
    return (
      matchesQuery &&
      matchesStatus &&
      (priority === "all" || lead.priority === priority)
    );
  });
}

const toEpochTime = (v: unknown): number => {
  if (v == null || v === "") return 0;
  const t = new Date(v as any).getTime();
  return Number.isNaN(t) ? 0 : t;
};

export function sortByAppliedDesc<T extends { createdAt?: unknown }>(leads: T[]): T[] {
  return [...leads].sort((a, b) => toEpochTime(b.createdAt) - toEpochTime(a.createdAt));
}

export function sortByAppliedAsc<T extends { createdAt?: unknown }>(leads: T[]): T[] {
  return [...leads].sort((a, b) => toEpochTime(a.createdAt) - toEpochTime(b.createdAt));
}
