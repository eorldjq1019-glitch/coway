export const statuses = {
  new: "신규",
  contacted: "연락 완료",
  qualified: "상담 진행",
  closed: "완료",
  archived: "보관",
} as const;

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
};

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

export function sortByAppliedDesc<T extends { createdAt?: unknown }>(leads: T[]): T[] {
  const toTime = (v: unknown): number => {
    if (v == null || v === "") return 0;
    const t = new Date(v as any).getTime();
    return Number.isNaN(t) ? 0 : t;
  };
  return [...leads].sort((a, b) => toTime(b.createdAt) - toTime(a.createdAt));
}

