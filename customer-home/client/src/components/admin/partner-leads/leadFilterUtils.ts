import {
  partnerStageOf as sharedPartnerStageOf,
  PARTNER_STAGE_LABELS,
  PARTNER_LEAD_STATUS_LABELS,
  partnerLeadStatusLabel,
  type PartnerStage as SharedPartnerStage,
} from "../../../../../shared/partnerStage";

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

export const partnerStatuses = PARTNER_LEAD_STATUS_LABELS;

export function getStatusLabel(status?: string | null): string {
  if (!status) return "기타";
  return (statuses as Record<string, string>)[status] ?? "기타";
}

export function getPartnerStatusLabel(status?: string | null): string {
  if (!status) return "기타";
  return partnerLeadStatusLabel(status) || getStatusLabel(status);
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

const META_SOURCES = new Set(["meta", "facebook", "fb", "instagram", "ig"]);

export function isMetaLead(lead: { utmSource?: string | null }): boolean {
  if (!lead.utmSource) return false;
  const normalized = lead.utmSource.trim().toLowerCase();
  return META_SOURCES.has(normalized);
}

export function partnerStageOf(lead: {
  status?: string | null;
  partnerApprovalStatus?: string | null;
  resultType?: string | null;
}): PartnerStage {
  const stage = sharedPartnerStageOf(lead);
  if (stage === "applying") return "new";
  return stage;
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
