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

export type PartnerStage = "new" | "interview" | "approved" | "rejected";

export function partnerStageOf(lead: {
  status?: string | null;
  partnerApprovalStatus?: string | null;
}): PartnerStage {
  // 1. 거절: 승인 거절 상태이거나, 상담 취소/거절/비승인 종결 상태인 경우 (접수에 절대 섞이지 않음)
  if (
    lead.partnerApprovalStatus === "rejected" ||
    lead.status === "rejected" ||
    lead.status === "cancelled" ||
    (lead.status === "closed" && lead.partnerApprovalStatus !== "approved")
  ) {
    return "rejected";
  }

  // 2. 승인 완료: 파트너 승인이 완료된 경우
  if (lead.partnerApprovalStatus === "approved") {
    return "approved";
  }

  // 3. 면접·상담: 연락 완료 또는 상담 진행 중인 경우
  if (
    lead.status === "qualified" ||
    lead.status === "contacted" ||
    lead.status === "scheduled"
  ) {
    return "interview";
  }

  // 4. 접수: 신규 지원자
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
